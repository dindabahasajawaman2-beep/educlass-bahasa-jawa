# Security Specification — EDUCLASS BAHASA JAWA

## 1. Data Invariants
1. **Single Teacher-Admin Authority**: Only the verified owner account (`dindabahasajawaman2@gmail.com` or explicit `/admins/{uid}` entry) can create/modify/delete classes, curriculum units, materials, assignments, quizzes, question banks, attendance sessions, grades, remedial records, teaching journals, and calendar events.
2. **Strict Student Class Isolation**: A student can ONLY read materials, assignments, quizzes, announcements, discussions, and calendar events for classes in which they hold an active `/enrollments/{studentUid}_{classId}` document.
3. **Strict Student Private Data Isolation**: A student can ONLY read/list their own `submissions`, `quizAttempts`, `attendanceRecords`, `gradeRecords` (when `published == true`), `remedialRecords`, `materialReads`, `interactiveScores`, and `privateMessages`. They can never read another student's PII, grades, or submissions.
4. **Anti-Duplicate & Server-Time Attendance**: Every attendance record uses deterministic ID `{studentUid}_{sessionId}`, checks `request.time == incoming().recordedAt`, verifies the session is `open`, and validates `tokenUsed` matches either `token` or `qrSecret` of the session.
5. **No Self-Assigned Teacher Role**: On `/users/{userId}` creation, non-admin users MUST set `role == 'student'` and cannot escalate to `'teacher'`.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Role Escalation on Profile Create**: Student creates `/users/{uid}` with `role: 'teacher'`.
2. **Unverified Email Spoofing**: Request with `email: 'dindabahasajawaman2@gmail.com'` and `email_verified: false` attempts to write `/classes/c1`.
3. **Cross-Student Submission Read**: Student A attempts `get` or `list` on `/submissions` with `studentUid != auth.uid`.
4. **Cross-Class Material Read**: Student not enrolled in `classB` attempts to read `/classes/classB/materials/m1`.
5. **Shadow Field Injection on Enrollment**: Student creates `/enrollments/{uid}_c1` with extra undocumented field `isAdmin: true`.
6. **Fake Invite Code Join**: Student creates `/enrollments/{uid}_c1` with `inviteCode: 'FAKE123'` that does not exist in `/inviteCodes`.
7. **Post-Grading Submission Tampering**: Student updates `/submissions/{uid}_a1` after `status == 'dinilai'` to overwrite `score: 100`.
8. **Duplicate Attendance Check-In / Wrong Token**: Student creates `/attendanceRecords/{uid}_s1` with an invalid `tokenUsed` or mismatched `recordedAt`.
9. **Question Bank Leak**: Student attempts to read `/questionBank/q1` containing answer keys.
10. **Unpublished Grade Leak**: Student attempts to read `/gradeRecords/g1` where `published == false`.
11. **Oversized ID Poisoning**: Request uses a 200-character document ID containing invalid characters (`../etc`).
12. **Blanket User List Scrape**: Student attempts `list` on `/users` to harvest other students' emails/phones.
