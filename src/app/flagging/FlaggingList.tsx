"use client";

/**
 * The interactive part of the Flagging view: the completion switch and one card per person with
 * their vetting answers and the viewer's flag. Each flag change is saved at once through
 * `setFlagAction` (one record write per click).
 */
import { useEffect, useState, useTransition } from "react";
import Alert from "react-bootstrap/Alert";
import ToggleButton from "react-bootstrap/ToggleButton";
import ToggleButtonGroup from "react-bootstrap/ToggleButtonGroup";

import type { FlaggingMode } from "@/auth/permissions";
import {
  SchemaFormResponse,
  type Field,
  type Values,
} from "@/components/forms";
import {
  flagVariant,
  isConfiguredFlag,
  neutralFlagSlug,
  safetyFlagSlug,
} from "@/models/flagDefinitions";
import type { FlagDefinition, FlagSlug } from "@/models/types";
import type { Translations } from "@/translations";

import {
  setFlagAction,
  setFlagsCompletedAction,
  type FlaggingActionResult,
} from "./actions";

export interface FlaggingPerson {
  userId: string;
  name: string;
  discordHandle: string | null;
  /** Absent in the names-only mode. */
  values?: Record<string, unknown>;
}

type Messages = Translations["Flagging"];

interface Props {
  mode: Exclude<FlaggingMode, "none">;
  /** The vetting survey without the fields shown in the card header. */
  fields: Field[];
  people: FlaggingPerson[];
  /** The viewer's own response, shown among `people` but not flaggable. */
  self: FlaggingPerson | null;
  /** The event's flags in screen order (`EventSettings.flags`). */
  definitions: FlagDefinition[];
  /** target id → flag slug; a slug the event no longer defines shows as neutral. */
  flags: Record<string, FlagSlug>;
  completed: boolean;
  mutualGreens: string[];
  messages: { Flagging: Messages; SchemaForm: Translations["SchemaForm"] };
}

export function FlagBadge({ flag }: { flag: FlagDefinition }) {
  return (
    <span className={`badge text-bg-${flagVariant(flag.slug)}`}>
      {flag.title}
    </span>
  );
}

type SaveState = "idle" | "saved" | "error" | "forbidden";

function useSaveState() {
  const [state, setState] = useState<SaveState>("idle");
  useEffect(() => {
    if (state !== "saved") return;
    const timeout = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timeout);
  }, [state]);
  return [state, setState] as const;
}

async function call(
  fn: () => Promise<FlaggingActionResult>,
): Promise<FlaggingActionResult> {
  try {
    return await fn();
  } catch {
    return { ok: false, reason: "generic" };
  }
}

function SaveIndicator({
  pending,
  state,
  messages,
}: {
  pending: boolean;
  state: SaveState;
  messages: Messages;
}) {
  if (pending) {
    return <small className="text-muted">{messages.saving}</small>;
  }
  switch (state) {
    case "saved":
      return <small className="text-success">{messages.saved}</small>;
    case "error":
      return <small className="text-danger">{messages.saveFailed}</small>;
    case "forbidden":
      return <small className="text-danger">{messages.forbidden}</small>;
    default:
      return null;
  }
}

function FlagControl({
  person,
  definitions,
  initial,
  messages,
}: {
  person: FlaggingPerson;
  definitions: FlagDefinition[];
  initial: FlagSlug;
  messages: Messages;
}) {
  const [choice, setChoice] = useState<FlagSlug>(initial);
  const [pending, startTransition] = useTransition();
  const [state, setState] = useSaveState();

  const onChange = (next: FlagSlug) => {
    const previous = choice;
    setChoice(next);
    setState("idle");
    startTransition(async () => {
      const result = await call(() => setFlagAction(person.userId, next));
      if (result.ok) {
        setState("saved");
      } else {
        setChoice(previous);
        setState(result.reason === "forbidden" ? "forbidden" : "error");
      }
    });
  };

  const name = `Flagging-${person.userId}`;
  const button = (flag: FlagDefinition) => (
    <ToggleButton
      key={flag.slug}
      id={`${name}-${flag.slug}`}
      type="radio"
      name={name}
      value={flag.slug}
      checked={choice === flag.slug}
      onChange={() => onChange(flag.slug)}
      variant={`outline-${flagVariant(flag.slug)}`}
      disabled={pending}
    >
      {flag.title}
    </ToggleButton>
  );
  const safety = definitions.find((flag) => flag.slug === safetyFlagSlug);

  return (
    <div
      className="d-flex flex-wrap align-items-center gap-2"
      role="radiogroup"
      aria-label={messages.yourFlag}
    >
      <div className="btn-group flex-wrap">
        {definitions.filter((flag) => flag.slug !== safetyFlagSlug).map(button)}
      </div>
      {safety ? button(safety) : null}
      <SaveIndicator pending={pending} state={state} messages={messages} />
    </div>
  );
}

function CompletionSwitch({
  initial,
  messages,
}: {
  initial: boolean;
  messages: Messages;
}) {
  const t = messages.completion;
  const [completed, setCompleted] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  const onChange = (value: boolean) => {
    const previous = completed;
    setCompleted(value);
    setError(false);
    startTransition(async () => {
      const result = await call(() => setFlagsCompletedAction(value));
      if (!result.ok) {
        setCompleted(previous);
        setError(true);
      }
    });
  };

  return (
    <section className="card mb-4">
      <div className="card-body">
        <h2 className="h5 card-title">{t.title}</h2>
        <ToggleButtonGroup
          type="radio"
          name="Flagging-completed"
          value={completed ? "completed" : "not-completed"}
          onChange={(value: string) => onChange(value === "completed")}
          className="d-flex flex-column flex-sm-row"
        >
          <ToggleButton
            id="Flagging-not-completed"
            value="not-completed"
            variant="outline-warning"
            className="text-start py-2"
            disabled={pending}
          >
            <strong className="d-block text-uppercase">{t.notCompleted}</strong>
            <small>{t.notCompletedHelp}</small>
          </ToggleButton>
          <ToggleButton
            id="Flagging-completed"
            value="completed"
            variant="outline-success"
            className="text-start py-2"
            disabled={pending}
          >
            <strong className="d-block text-uppercase">{t.completed}</strong>
            <small>{t.completedHelp}</small>
          </ToggleButton>
        </ToggleButtonGroup>
        {error ? (
          <Alert variant="danger" className="mt-3 mb-0">
            {t.saveFailed}
          </Alert>
        ) : null}
      </div>
    </section>
  );
}

function cardId(person: FlaggingPerson): string {
  return `Flagging-person-${person.userId}`;
}

/** A check in a filled circle (Bootstrap Icons' check-circle-fill), in the green of the flag. */
function MutualGreenIcon({ label }: { label: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      fill="currentColor"
      viewBox="0 0 16 16"
      className="text-success ms-1 align-text-bottom"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0m-3.97-3.03a.75.75 0 0 0-1.08.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-.01-1.05z" />
    </svg>
  );
}

function TableOfContents({
  people,
  selfId,
  mutual,
  messages,
}: {
  people: FlaggingPerson[];
  selfId: string | undefined;
  /** The viewer's mutual greens, marked with an icon. */
  mutual: ReadonlySet<string>;
  messages: Messages;
}) {
  return (
    <nav className="card mb-4" aria-labelledby="Flagging-contents">
      <div className="card-body">
        <h2 id="Flagging-contents" className="h5 card-title">
          {messages.contentsTitle}
        </h2>
        <ul className="list-unstyled row row-cols-1 row-cols-sm-2 row-cols-lg-3 mb-0">
          {people.map((person) => (
            <li key={person.userId} className="col">
              <a href={`#${cardId(person)}`}>
                {person.name}
                {person.userId === selfId ? ` (${messages.you})` : ""}
              </a>
              {person.userId !== selfId && mutual.has(person.userId) ? (
                <MutualGreenIcon label={messages.mutualGreen} />
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

export function FlaggingList({
  mode,
  fields,
  people,
  self,
  definitions,
  flags,
  completed,
  mutualGreens,
  messages,
}: Props) {
  const t = messages.Flagging;
  const everyone = self ? [self, ...people] : people;
  const mutual = new Set(mutualGreens);
  const choiceOf = (userId: string): FlagSlug =>
    isConfiguredFlag(flags[userId], definitions)
      ? flags[userId]
      : neutralFlagSlug;
  const neutral: FlagDefinition = definitions.find(
    (flag) => flag.slug === neutralFlagSlug,
  ) ?? { slug: neutralFlagSlug, title: neutralFlagSlug, definition: "" };
  const badgeOf = (userId: string) => (
    <FlagBadge
      flag={
        definitions.find((flag) => flag.slug === choiceOf(userId)) ?? neutral
      }
    />
  );

  if (mode === "names-only") {
    if (people.length === 0) {
      return <div className="alert alert-info">{t.namesOnlyEmpty}</div>;
    }
    return (
      <ul className="list-group">
        {people.map((person) => (
          <li
            key={person.userId}
            className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2"
          >
            <span>
              {person.name}
              {person.discordHandle && person.discordHandle !== person.name ? (
                <span className="text-muted ms-2">{person.discordHandle}</span>
              ) : null}
            </span>
            {badgeOf(person.userId)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      {mode === "flagging" ? (
        <CompletionSwitch initial={completed} messages={t} />
      ) : null}
      {people.length === 0 ? (
        <div className="alert alert-info">{t.empty}</div>
      ) : null}
      {everyone.length > 0 ? (
        <TableOfContents
          people={everyone}
          selfId={self?.userId}
          mutual={mutual}
          messages={t}
        />
      ) : null}
      {everyone.map((person) => {
        const isSelf = person.userId === self?.userId;
        const isMutual = !isSelf && mutual.has(person.userId);
        // The viewer's own card and mutual greens stand out: border and header in colour.
        const accent = isSelf ? "primary" : isMutual ? "success" : null;
        const accentBackground = accent ? `bg-${accent} text-white` : "";
        return (
          <section
            key={person.userId}
            id={cardId(person)}
            className={`card mb-3 ${accent ? `border-${accent} border-2` : ""}`}
          >
            <div
              className={`card-header d-flex flex-wrap align-items-baseline gap-2 ${accentBackground}`}
            >
              <h2 className="h5 mb-0">{person.name}</h2>
              {person.discordHandle ? (
                <span className={accent ? "" : "text-muted"}>
                  {person.discordHandle}
                </span>
              ) : null}
            </div>
            <div className="card-body">
              <SchemaFormResponse
                fields={fields}
                values={(person.values ?? {}) as Values}
                messages={messages.SchemaForm}
              />
            </div>
            {isSelf && mode === "readonly" ? null : (
              <div
                className={`card-footer ${isMutual && mode !== "flagging" ? accentBackground : ""}`}
              >
                {isSelf ? (
                  <span className="text-muted fst-italic">{t.ownResponse}</span>
                ) : isMutual && mode !== "flagging" ? (
                  // A mutual green says what the viewer's flag is, so it replaces that line.
                  <strong title={t.mutualGreenHelp}>{t.mutualGreen}</strong>
                ) : mode === "flagging" ? (
                  <FlagControl
                    person={person}
                    definitions={definitions}
                    initial={choiceOf(person.userId)}
                    messages={t}
                  />
                ) : (
                  <span>
                    {t.yourFlag}: {badgeOf(person.userId)}
                  </span>
                )}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
