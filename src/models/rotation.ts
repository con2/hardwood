/**
 * Audience key rotation, for when someone who held an audience key must lose it: a departed GM
 * (GM key) or a departed admin who could read the session secret (both keys). Run by
 * `npm run rotate-key` with the recovery key or a GM's credentials. Everyone affected signs in
 * again; their next sign-in opens the new key.
 */
import {
  bindPublicKey,
  verifiedPublicKey,
  type AudienceKeys,
} from "@/crypto/keys";
import {
  generateKeyPair,
  open,
  randomKey,
  seal,
  toBase64Url,
  unwrap,
  wrap,
} from "@/crypto/primitives";
import {
  feedbackMac,
  isAuthenticFeedback,
  isAuthenticRecord,
  recordMac,
  rewriteEventSettingsAndSurveys,
  verifyGmKey,
} from "@/crypto/records";
import { db, type Transaction } from "@/prisma/db";

type RotationKeys = AudienceKeys & { gmKey: Uint8Array };

/** Rows whose mac does not verify under the current INVITEE key, or records in an old format. */
export class UnauthenticRows extends Error {
  constructor(
    readonly recordIds: string[],
    readonly feedbackIds: string[],
  ) {
    super("Some rows do not verify under the INVITEE key");
    this.name = "UnauthenticRows";
  }
}

/** Both audience keys wrapped under the recovery key, which may be a new one. */
function recoveryWraps(
  inviteeKey: Uint8Array,
  gmKey: Uint8Array,
  recoveryKey: Uint8Array,
) {
  return {
    inviteeKeyRecoveryWrap: wrap(inviteeKey, recoveryKey),
    gmKeyRecoveryWrap: wrap(gmKey, recoveryKey),
  };
}

/**
 * Replaces the GM audience key: re-seals the GM wraps of every record and feedback and every
 * invitation token to the new public key, gives the new key to every GM, and signs the GMs out.
 * `demote` first takes the GM role from that user. Returns the new public key for the
 * deployment's GM_PUBLIC_KEY: until it is deployed, invitees seal to the old key, so keep the site
 * down until then.
 */
export async function rotateGmKey(
  keys: RotationKeys,
  recoveryKey: Uint8Array,
  { demote }: { demote?: string } = {},
): Promise<{ gmPublicKey: string }> {
  await verifyGmKey(keys.gmKey);
  const next = generateKeyPair();

  await db.transaction(async (tx: Transaction) => {
    if (demote && !(await tx.orm.public.User.first({ id: demote }))) {
      throw new Error("User not found");
    }

    for (const row of await tx.orm.public.EncryptedRecord.where((r) =>
      r.gmKeyWrap.isNotNull(),
    ).all()) {
      await tx.orm.public.EncryptedRecord.where({ id: row.id }).updateFirst({
        gmKeyWrap: seal(open(row.gmKeyWrap!, keys.gmKey), next.publicKey),
      });
    }

    for (const row of await tx.orm.public.Feedback.all()) {
      await tx.orm.public.Feedback.where({ id: row.id }).updateFirst({
        gmKeyWrap: seal(open(row.gmKeyWrap, keys.gmKey), next.publicKey),
      });
    }

    for (const user of await tx.orm.public.User.all()) {
      const isGm = user.isGm && user.id !== demote;
      await tx.orm.public.User.where({ id: user.id }).updateFirst({
        invitationTokenWrap: seal(
          open(user.invitationTokenWrap, keys.gmKey),
          next.publicKey,
        ),
        isGm,
        gmKeyWrap: isGm
          ? seal(next.privateKey, verifiedPublicKey(user, keys.inviteeKey))
          : null,
        sessionEpoch: user.sessionEpoch + (user.isGm ? 1 : 0),
      });
    }

    await tx.orm.public.Event.where({ id: 1 }).updateFirst({
      gmPublicKey: toBase64Url(next.publicKey),
      ...recoveryWraps(keys.inviteeKey, next.privateKey, recoveryKey),
    });
  });

  return { gmPublicKey: toBase64Url(next.publicKey) };
}

/**
 * Replaces the INVITEE audience key: re-wraps every record, event settings and survey data key
 * under the new key, recomputes record and feedback macs and key bindings (all derive from it),
 * seals it to every user and signs everyone out. Throws `UnauthenticRows`, changing nothing, if
 * any record or feedback does not verify under the current key.
 */
export async function rotateInviteeKey(
  keys: RotationKeys,
  recoveryKey: Uint8Array,
): Promise<void> {
  await verifyGmKey(keys.gmKey);
  const nextKey = randomKey();

  await db.transaction(async (tx: Transaction) => {
    const records = await tx.orm.public.EncryptedRecord.all();
    const feedbacks = await tx.orm.public.Feedback.all();

    // The new macs vouch for every row, so a row the current key does not vouch for must not
    // get one: that would turn a forgery into a record readers accept.
    const badRecords = records.filter(
      (row) => !isAuthenticRecord(row, keys.inviteeKey),
    );
    const badFeedbacks = feedbacks.filter(
      (row) => !isAuthenticFeedback(row, keys.inviteeKey),
    );
    if (badRecords.length > 0 || badFeedbacks.length > 0) {
      throw new UnauthenticRows(
        badRecords.map((row) => row.id),
        badFeedbacks.map((row) => row.id),
      );
    }

    for (const row of records) {
      await tx.orm.public.EncryptedRecord.where({ id: row.id }).updateFirst({
        inviteeKeyWrap: row.inviteeKeyWrap
          ? wrap(unwrap(row.inviteeKeyWrap, keys.inviteeKey), nextKey)
          : null,
        mac: recordMac(row, row.ciphertext, nextKey),
      });
    }

    for (const row of feedbacks) {
      await tx.orm.public.Feedback.where({ id: row.id }).updateFirst({
        mac: feedbackMac(row.id, row.ciphertext, nextKey),
      });
    }

    await rewriteEventSettingsAndSurveys(keys, nextKey, tx);

    for (const user of await tx.orm.public.User.all()) {
      const publicKey = verifiedPublicKey(user, keys.inviteeKey);
      await tx.orm.public.User.where({ id: user.id }).updateFirst({
        inviteeKeyWrap: seal(nextKey, publicKey),
        publicKeyBinding: bindPublicKey(user.id, publicKey, nextKey),
        sessionEpoch: user.sessionEpoch + 1,
      });
    }

    await tx.orm.public.Event.where({ id: 1 }).updateFirst(
      recoveryWraps(nextKey, keys.gmKey, recoveryKey),
    );
  });
}
