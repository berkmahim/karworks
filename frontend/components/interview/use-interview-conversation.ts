"use client";

import { useConversation } from "@elevenlabs/react";
import { useFakeConversation } from "./use-fake-conversation";

/**
 * The interview room's voice-SDK seam. In production this is the real
 * ElevenLabs `useConversation` hook, untouched. In E2E runs
 * (`NEXT_PUBLIC_E2E === "1"`) it resolves to a deterministic fake so Playwright
 * can drive the full room → evaluation flow without a live voice service.
 *
 * The branch is a build-time constant, so the same hook is called on every
 * render (React's rules-of-hooks are satisfied). The fake is cast to the real
 * hook's type so the room stays fully type-checked against the production SDK.
 */
const E2E_VOICE_STUB = process.env.NEXT_PUBLIC_E2E === "1";

export const useInterviewConversation = (
  E2E_VOICE_STUB ? useFakeConversation : useConversation
) as unknown as typeof useConversation;
