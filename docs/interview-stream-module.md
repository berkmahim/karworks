# InterviewStreamModule — Real-time AI Interview Engine

## Overview

`InterviewStreamModule` provides the WebSocket infrastructure that proxies
real-time audio between the candidate's browser and the OpenAI Realtime API.
It consists of three components:

```
Browser (Socket.IO) ←→ InterviewGateway ←→ OpenaiRealtimeService ←→ OpenAI wss://
```

---

## Components

### WsAuthGuard (`src/common/guards/ws-auth.guard.ts`)

WebSocket-specific Clerk authentication guard.

- Reads the JWT from `socket.handshake.auth.token` or the `Authorization` header.
- Verifies it with `@clerk/backend` `verifyToken`.
- Attaches the decoded payload to `socket.data.auth` on success.
- Throws `WsException` on missing or invalid tokens.

Applied with `@UseGuards(WsAuthGuard)` on individual message handlers.

### InterviewGateway (`src/interview-stream/interview.gateway.ts`)

Socket.IO gateway on namespace `/interview-stream`.

| Event (server receives) | Payload | Description |
|---|---|---|
| `start_interview` | `{ interviewId }` | Joins room, opens OpenAI session |
| `audio_in` | `{ interviewId, audio: base64 }` | Forwards PCM16 audio to OpenAI |
| `end_interview` | `{ interviewId }` | Tears down OpenAI session, leaves room |

| Event (server emits) | Payload | Description |
|---|---|---|
| `audio_out` | `{ interviewId, audio: base64 }` | AI audio delta broadcast to room |
| `start_interview` | `{ status: "started" }` | Acknowledgement |
| `end_interview` | `{ status: "ended" }` | Acknowledgement |

**Room strategy:** each `interviewId` is a Socket.IO room. All members of the
room receive `audio_out`, enabling a recruiter to observe sessions in Phase 5.

### OpenaiRealtimeService (`src/interview-stream/openai-realtime.service.ts`)

Manages N concurrent WebSocket connections to `wss://api.openai.com/v1/realtime`.

- `connectToOpenAI(interviewId, onAudioOut)` — opens a session, registers callback.
- `sendAudio(interviewId, audioBase64)` — sends `input_audio_buffer.append` event.
- `disconnectFromOpenAI(interviewId)` — gracefully closes the session.
- `onModuleDestroy()` — tears down all sessions on app shutdown.

Sessions are keyed by `interviewId` in a `Map<string, RealtimeSession>`.

---

## Client Integration

### useInterviewStream (`frontend/hooks/useInterviewStream.ts`)

React hook that manages the Socket.IO client connection.

```ts
const { status, error, startInterview, sendAudioChunk, endInterview } =
  useInterviewStream(interviewId, onAudioOut);
```

| Return | Type | Description |
|---|---|---|
| `status` | `ConnectionStatus` | `idle` → `connecting` → `connected` / `error` / `disconnected` |
| `error` | `string \| null` | Last connection error message |
| `startInterview()` | `() => void` | Emits `start_interview` to gateway |
| `sendAudioChunk(buf)` | `(ArrayBuffer) => void` | Base64-encodes and emits `audio_in` |
| `endInterview()` | `() => void` | Emits `end_interview`, disconnects socket |

Authentication is handled transparently: the hook calls `getToken()` from
`useAuth()` and passes it in the Socket.IO handshake auth object.

---

## Environment Variables

| Key | Where | Description |
|---|---|---|
| `OPENAI_API_KEY` | `backend/.env` | OpenAI API key for Realtime API |
| `NEXT_PUBLIC_BACKEND_URL` | `frontend/.env.local` | Backend origin for Socket.IO connection |

---

## Phase 5 Additions (not yet implemented)

- PCM16 audio buffering via AudioWorklet
- OpenAI session configuration (voice, instructions, turn detection)
- Transcript persistence to `Interview.transcript` column
- Recruiter live-observer room join
