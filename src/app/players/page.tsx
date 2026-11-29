import {
  AutoSubmitForm,
  DataTable,
  formatDateTime,
  ModalButton,
} from "@con2/components";
import Link from "next/link";

import { requireGm } from "@/auth/viewer";
import { eventLocale, eventTimezone } from "@/config";
import {
  listPlayers,
  playerLabel,
  responseStates,
  type PlayerErrorReason,
  type ResponseState,
} from "@/models/players";
import {
  deletableStatuses,
  isUiStatus,
  uiStatuses,
} from "@/models/playerStatus";
import { getTranslations } from "@/translations";

import {
  completeCastingAction,
  deletePlayersAction,
  revertCastingAction,
} from "./actions";
import { playerColumns } from "./columns";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function single(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

function responseStateFilter(value: string): ResponseState | null {
  return (responseStates as readonly string[]).includes(value)
    ? (value as ResponseState)
    : null;
}

const responseFilterSlugs = ["vetting", "flagging", "practical"] as const;

/** `group=-` filters for invitees without a character group. */
const noGroup = "-";

export default async function PlayersPage({ searchParams }: Props) {
  const viewer = await requireGm();
  const t = getTranslations();
  const m = t.Players;
  const params = await searchParams;
  const settings = viewer.settings;
  // Once the player selection is published, the selected players are the default. The filter
  // form always sends `status` (empty for "all"), so only a bare link gets the default.
  const statusFilter =
    params.status === undefined && settings.castingCompletedAt
      ? "SELECTED"
      : single(params.status);
  const groupFilter = single(params.group);
  const responseFilters = responseFilterSlugs.map((slug) => ({
    slug,
    state: responseStateFilter(single(params[slug])),
  }));
  const errorParam = single(params.error);
  const error =
    errorParam in m.errors ? m.errors[errorParam as PlayerErrorReason] : null;

  const players = await listPlayers(viewer.keys);
  const hasInvitees = players.some((row) => !row.isGm);
  const rows = players.filter(
    (row) =>
      (!isUiStatus(statusFilter) || row.uiStatus === statusFilter) &&
      (!groupFilter ||
        (groupFilter === noGroup
          ? row.attributes.characterGroup === null
          : row.attributes.characterGroup === groupFilter)) &&
      responseFilters.every(({ slug, state }) => !state || row[slug] === state),
  );
  // Bulk deletion covers exactly the rows shown, and only under a deletable status filter.
  const deletableFilter =
    isUiStatus(statusFilter) &&
    deletableStatuses.includes(statusFilter) &&
    rows.length > 0
      ? statusFilter
      : null;
  const castingCompletedAt = settings.castingCompletedAt
    ? new Date(settings.castingCompletedAt)
    : null;

  return (
    <div className="container-fluid mt-4 mb-4">
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <h1 className="mb-0 me-auto">{m.title}</h1>
        <Link href="/players/invite" className="btn btn-primary">
          {m.links.createInvites}
        </Link>
        <Link
          href="/players/summary/vetting"
          className="btn btn-outline-primary"
        >
          {m.links.vettingSummary}
        </Link>
        <Link
          href="/players/summary/practical"
          className="btn btn-outline-primary"
        >
          {m.links.practicalSummary}
        </Link>
        <Link href="/players/flags" className="btn btn-outline-primary">
          {m.links.flags}
        </Link>
      </div>

      {error ? (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      ) : null}

      <div className="card mb-3">
        <div className="card-body d-flex flex-wrap gap-3 align-items-center">
          {castingCompletedAt ? (
            <>
              <span className="badge text-bg-success fs-6">
                {m.casting.completedAt}{" "}
                {formatDateTime(castingCompletedAt, eventLocale, eventTimezone)}
              </span>
              <ModalButton
                title={m.casting.revert.title}
                className="btn btn-outline-danger"
                action={revertCastingAction}
                messages={m.casting.revert}
                submitButtonVariant="danger"
              >
                <p className="mb-0">{m.casting.revert.confirm}</p>
              </ModalButton>
            </>
          ) : (
            <>
              <span className="text-muted">{m.casting.notCompleted}</span>
              <ModalButton
                title={m.casting.complete.title}
                className="btn btn-success"
                action={completeCastingAction}
                messages={m.casting.complete}
                submitButtonVariant="success"
              >
                <p className="mb-0">{m.casting.complete.confirm}</p>
              </ModalButton>
            </>
          )}
        </div>
      </div>

      <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
        <AutoSubmitForm
          method="get"
          action="/players"
          className="d-flex flex-wrap gap-3 align-items-end me-auto"
        >
          <div>
            <label htmlFor="Players-status" className="form-label">
              {m.filters.status}
            </label>
            <select
              // Uncontrolled: remount when a link changes the filter under it.
              key={statusFilter}
              id="Players-status"
              name="status"
              className="form-select Players-filter"
              defaultValue={isUiStatus(statusFilter) ? statusFilter : ""}
            >
              <option value="">{m.filters.all}</option>
              {uiStatuses.map((status) => (
                <option key={status} value={status}>
                  {t.UserStatus[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="Players-group" className="form-label">
              {m.filters.characterGroup}
            </label>
            <select
              id="Players-group"
              name="group"
              className="form-select Players-filter"
              defaultValue={groupFilter}
            >
              <option value="">{m.filters.all}</option>
              <option value={noGroup}>{m.filters.noGroup}</option>
              {settings.characterGroups.map((group) => (
                <option key={group.slug} value={group.slug}>
                  {group.title}
                </option>
              ))}
            </select>
          </div>
          {responseFilters.map(({ slug, state }) => (
            <div key={slug}>
              <label htmlFor={`Players-${slug}`} className="form-label">
                {m.columns[slug]}
              </label>
              <select
                id={`Players-${slug}`}
                name={slug}
                className="form-select Players-filter"
                defaultValue={state ?? ""}
              >
                <option value="">{m.filters.all}</option>
                {responseStates.map((option) => (
                  <option key={option} value={option}>
                    {m.responseState[option]}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <noscript>
            <button type="submit" className="btn btn-outline-primary">
              {m.filters.submit}
            </button>
          </noscript>
        </AutoSubmitForm>
        {deletableFilter ? (
          <ModalButton
            // The hidden inputs are uncontrolled: remount when the rows change.
            key={rows.map((row) => row.id).join()}
            title={m.deleteMatching.title(rows.length)}
            className="btn btn-outline-danger"
            action={deletePlayersAction}
            // Only the strings: the functions cannot cross to the client component.
            messages={{
              submit: m.deleteMatching.submit,
              cancel: m.deleteMatching.cancel,
            }}
            submitButtonVariant="danger"
          >
            <input type="hidden" name="status" value={deletableFilter} />
            <p>{m.deleteMatching.confirm(rows.length)}</p>
            <ul className="overflow-auto" style={{ maxHeight: "16rem" }}>
              {rows.map((row) => (
                <li key={row.id}>
                  <input type="hidden" name="userId" value={row.id} />
                  {playerLabel(row) || m.noName}
                </li>
              ))}
            </ul>
            <p className="mb-0">{m.deleteMatching.consequences}</p>
          </ModalButton>
        ) : null}
      </div>

      {hasInvitees ? null : (
        <div className="alert alert-info">
          {m.noInvitees}{" "}
          <Link href="/players/invite" className="alert-link">
            {m.links.createInvites}
          </Link>
        </div>
      )}

      {rows.length === 0 ? (
        players.length > 0 ? (
          <p className="text-muted">{m.noMatches}</p>
        ) : null
      ) : (
        <DataTable
          rows={rows}
          columns={playerColumns({ t, settings, viewerId: viewer.user.id })}
          getRowKey={(row) => row.id}
          getTotalMessage={m.total}
          className="table table-sm table-striped text-nowrap"
          responsive
        />
      )}
    </div>
  );
}
