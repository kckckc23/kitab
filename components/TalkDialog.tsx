"use client";

import { useEffect, useRef, useState } from "react";
import type { ConversationAgent } from "@/vendor/sarvam-voice-agents";
import { useLocale } from "@/components/LocaleProvider";
import type { Message } from "@/lib/i18n";
import { chatLanguage, findLanguage } from "@/lib/languages";

export type TalkAgent = { org: string; workspace: string; app: string };
type Props = { agent: TalkAgent; pageText: string; language: string; onClose: () => void };
type Line = { who: "you" | "kitab"; text: string };

const MAX_MS = 3 * 60 * 1000; // conversations are billed by the minute

/** A spoken conversation about the open page, with a Sarvam Voice Agent. */
export function TalkDialog({ agent, pageText, language, onClose }: Props) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [status, setStatus] = useState<Message>("Connecting…");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<Message | null>(null);

  useEffect(() => {
    let closed = false;
    let call: ConversationAgent | null = null;
    dialog.current?.showModal();

    async function start() {
      const sdk = await import("@/vendor/sarvam-voice-agents");
      if (closed) return;
      const spoken = chatLanguage(findLanguage(language));
      call = new sdk.ConversationAgent({
        apiKey: "", // the server adds the key, see app/api/talk
        baseUrl: "/api/talk/",
        config: {
          org_id: agent.org,
          workspace_id: agent.workspace,
          app_id: agent.app,
          user_identifier_type: "custom",
          user_identifier: "kitab-reader",
          interaction_type: sdk.InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
          agent_variables: { page_text: pageText.slice(0, 4000), reader_language: spoken },
        },
        audioInterface: new sdk.BrowserAudioInterface(),
        stateCallback: (state) => {
          if (closed) return;
          if (state === sdk.AgentState.SPEAKING) setStatus("Kitab is speaking");
          else if (state === sdk.AgentState.LISTENING || state === sdk.AgentState.CONNECTED) setStatus("Listening. Ask anything about this page.");
          else if (state === sdk.AgentState.ERROR) setError("The conversation could not start. Close this and try again.");
        },
        transcriptCallback: async (message) => {
          if (!closed) setLines((all) => [...all, { who: message.role === "user" ? "you" : "kitab", text: message.content }]);
        },
        endCallback: async () => { if (!closed) setStatus("The conversation has ended."); },
      });
      await call.start();
      if (closed) { await call.stop(); return; }
      if (!(await call.waitForConnect(15)) && !closed) throw new Error("not connected");
    }

    start().catch((e: unknown) => {
      if (closed) return;
      const denied = e instanceof DOMException && e.name === "NotAllowedError";
      setError(denied
        ? "Kitab can’t use the microphone. Allow it in your browser’s site settings, then try again."
        : "The conversation could not start. Close this and try again.");
    });
    const timer = setTimeout(() => void call?.stop().catch(() => undefined), MAX_MS);
    return () => {
      closed = true;
      clearTimeout(timer);
      void call?.stop().catch(() => undefined);
    };
  }, [agent, pageText, language]);

  return (
    <dialog ref={dialog} className="language-dialog" aria-labelledby="talk-title" onClose={onClose}>
      <div className="language-body">
        <header>
          <h2 id="talk-title">{t("Talk about this page")}</h2>
          <button type="button" className="text-button" onClick={() => dialog.current?.close()}>{t("End")}</button>
        </header>
        {error ? <p className="correction" role="alert">{t(error)}</p> : <p className="talk-status" role="status">{t(status)}</p>}
        <div className="talk-lines">
          {lines.map((l, i) => (
            <p key={i} className={l.who === "kitab" ? "ink" : undefined} dir="auto">
              <span className="sr-only">{l.who === "kitab" ? "Kitab: " : "You: "}</span>{l.text}
            </p>
          ))}
        </div>
        <p className="hint">{t("Conversations end after three minutes.")}</p>
      </div>
    </dialog>
  );
}
