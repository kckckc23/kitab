/** The parts of @sarvam/voice-agents-sdk/browser that Kitab uses. */

export enum InteractionType { CHAT = "chat", CALL = "call" }

export enum AgentState {
  IDLE = "idle",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  LISTENING = "listening",
  SPEAKING = "speaking",
  ERROR = "error",
}

export class BrowserAudioInterface {
  constructor(sampleRate?: number);
}

export class ConversationAgent {
  constructor(options: {
    apiKey: string;
    baseUrl?: string;
    config: {
      org_id: string;
      workspace_id: string;
      app_id: string;
      user_identifier_type: string;
      user_identifier: string;
      interaction_type: InteractionType;
      input_sample_rate: 8000 | 16000;
      output_sample_rate: 16000 | 22050;
      agent_variables?: Record<string, string>;
    };
    audioInterface?: BrowserAudioInterface;
    stateCallback?: (state: AgentState) => void;
    transcriptCallback?: (message: { role: "user" | "bot"; content: string }) => Promise<void>;
    endCallback?: () => Promise<void>;
  });
  start(): Promise<void>;
  stop(): Promise<void>;
  waitForConnect(timeoutSeconds?: number): Promise<boolean>;
}
