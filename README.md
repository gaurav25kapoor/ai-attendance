# AI Attendance System

> LMS-integrated AI attendance platform combining browser-based face recognition, anti-spoofing, classroom verification, Redis session management, and automated LMS attendance submission.

## Key Engineering Highlights

| Capability | Implementation |
| --- | --- |
| Face identity | Browser face-api.js 128-D descriptors with Euclidean matching |
| Face threshold | Configurable; defaults to `0.45` |
| Liveness | Silent Face Anti-Spoofing / MiniFASNet |
| Location | DINOv2 features with `location_model.pkl` classifier |
| Backend | FastAPI with asynchronous LMS requests and review polling |
| State | Redis sessions, marks, attempt counters, snapshots, and embedding cache |
| LMS | REST integration with bearer-token authentication |
| Frontend | Next.js, React, TypeScript, Tailwind, webcam capture, typed API layer |
| Review | Deferred anti-spoof and location-review pipeline |
| Deployment | Vercel/Netlify frontend support with public HTTPS backend URL validation |

## System Architecture

```mermaid
flowchart TD
  LMS[LMS portal and REST API<br/>identity - roster - attendance] -->|Bearer token| Web[Next.js frontend]
  Web -->|Authorization header, JPEG, 128-D descriptor| API[FastAPI backend]
  API <-->|identity - face enrollment - roster - PRESENT/ABSENT| LMS
  API -->|sessions - attempts - embeddings - snapshots| Redis[(Redis with TTLs)]
  Redis --> Review[Deferred ML review worker]
  Review -->|MiniFASNet liveness| AntiSpoof[Silent Face Anti-Spoofing]
  Review -->|DINOv2 features| Location[location_model.pkl<br/>Classroom 1/2/3 or Non-Classroom]
  Review -->|review status| Redis
```

The live request validates LMS identity and compares compatible browser descriptors. Snapshot-based liveness and location checks are queued for deferred review so they do not block attendance marking.

## ML Pipeline

### Identity

```text
Webcam -> face detection -> 128-D descriptor -> Euclidean distance -> 0.45 threshold -> identity match
```

Face enrollment and attendance both use the same face-api.js descriptor format. The backend rejects non-128-D or incompatible stored enrollments and normalizes vectors before calculating Euclidean distance.

### Liveness

```text
Attendance snapshot -> MiniFASNet / Silent Face Anti-Spoofing -> Live / Spoof
```

### Location

```text
Attendance snapshot -> DINOv2 features -> location_model.pkl -> Classroom 1 / 2 / 3 / Non-Classroom
```

When `DEFER_ML_REVIEW=true`, MiniFASNet and DINOv2 run in the review worker after attendance submission. The worker retains the resulting Present, Flagged, or Rejected review state; it does not fabricate an ML result when an optional model is disabled.

## Student and Teacher Workflows

```text
Student: LMS login -> identity -> face enrollment -> select active class -> webcam capture
         -> 128-D embedding -> face match -> attendance mark -> deferred review

Teacher: LMS login -> start class session -> import roster -> monitor attendance
         -> review status -> submit attendance -> LMS PRESENT / ABSENT
```

Teachers start a Redis-backed session from an LMS class-session ID. Submission writes marked roster members as `PRESENT` and unmarked members as `ABSENT` through the LMS integration.

## Security & Reliability

- Every LMS route authenticates with a bearer token and validates identity server-side; `/lms/auth/me` returns only UI-safe identity fields.
- The browser API layer sends the token only in `Authorization` and clears browser storage when it receives a 401 response. The backend deliberately does not log raw authorization values.
- Failed face matches are recorded per student and session. The server locks further attempts after two failures.
- Teacher/student IP mismatch is preserved as a review flag, not silently ignored.
- Redis session state, failure records, snapshots, review locks, and cached embeddings use TTL-based transient storage. Snapshot endpoints require LMS authentication.
- LMS URLs, Redis settings, CORS origins, feature flags, and the frontend API URL are environment driven. The production frontend rejects a configured private/LAN backend URL on Vercel.

## API Surface

All endpoints use `Authorization: Bearer <LMS token>`.

| Endpoint | Purpose |
| --- | --- |
| `GET /lms/auth/me` | Validate the LMS token and retrieve safe identity fields |
| `POST /lms/face/register` | Enroll a 128-D browser descriptor |
| `POST /lms/attendance/start` | Import the LMS class roster and create a session |
| `POST /lms/attendance/mark` | Match a webcam descriptor and retain a review snapshot |
| `GET /lms/attendance/status`, `/roster` | Read attendance, failure, roster, and review state |
| `POST /lms/attendance/submit` | Submit `PRESENT` / `ABSENT` outcomes to the LMS |

## External Dependencies

The repository contains the application integration and implementation. A live LMS transaction requires the target LMS API and credentials to be configured in the deployment environment.

- Reachable LMS and valid LMS credentials/tokens
- Redis
- face-api model assets for browser recognition
- MiniFASNet anti-spoof model files when liveness is enabled
- DINOv2 availability and `location_model.pkl` when location review is enabled

These are normal deployment requirements; this repository does not claim a live LMS or Redis transaction was executed here.

## Implementation Status

- [x] LMS authentication integration
- [x] LMS identity retrieval
- [x] Face enrollment
- [x] 128-D face embeddings
- [x] Face matching
- [x] Attendance session management
- [x] Redis state management
- [x] Attempt limits / lockout
- [x] Teacher roster
- [x] LMS attendance submission
- [x] Deferred anti-spoof review
- [x] DINOv2 location review
- [x] Environment-based configuration
- [x] Production frontend build configuration

Live LMS/Redis integration testing requires external deployment configuration.

## Repository Guide

```text
frontend/app/login, register-student, dashboard, admin  LMS user flows
frontend/lib/face-recognition.ts                         Browser descriptor generation
frontend/lib/api.ts                                      Typed authenticated API client
backend/lms_attendance_routes.py                         LMS-facing attendance contract
backend/lms_client.py                                    Async LMS REST client
backend/lms_redis_store.py                               TTL-backed sessions and review data
backend/session_review.py                                Deferred review worker
backend/face_matching.py                                 128-D validation and threshold matching
```

`student_store.py` and `local_db.py` are retained legacy helpers; the active FastAPI LMS application does not use them.

## Configuration Reference

Copy `backend/.env.example` to `backend/.env` and provide deployment-specific values for `LMS_API_BASE`, Redis, CORS, and ML feature flags. The frontend uses `NEXT_PUBLIC_API_URL`; hosted builds require a public HTTPS backend, not localhost or a private LAN address.
