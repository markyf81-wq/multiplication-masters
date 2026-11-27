# Multiplication Masters

A quick times-table memory game for ages 8–12. Plain HTML, CSS and JavaScript: no framework, package installation or build step. Designed for a short classroom session, and available for unlimited practice at home.

## For teachers: getting started

This game helps students memorise multiplication facts through short flashcard sessions and immediate practice of facts they missed. It is designed to fit into a few minutes of morning practice. Students can also use it at home as often as they like.

- **Start a game:** choose one times table and select **Start game**. A five-second countdown gives the student time to get ready. Students type answers and press Enter.
- **See earned medals:** the student's main screen shows **My medals** prominently above the times tables, with their earned medals and a count out of 12. Uncollected tables have numbered spaces. Open **View medals** for the full collection and trophy.
- **Use the teacher desk:** sign in with your approved teacher Google account. New teachers start without a class name or students. Create and name a class and choose its shared password before adding or importing students. You can have multiple classes; only your assigned classes and their students appear in your roster and results.
- **Add another teacher (super admins):** in **Students > Teachers**, add their Google email and confirm. They start as a teacher without a class. A prepared invitation opens in your email app for you to send; the app never sends student invitations or accesses a mailbox. Super admins can disable, restore or delete other teacher approvals; you cannot change your own access.
- **Class passwords:** the **Classes** table shows the password for each class you manage. Use **Change password** to update all student logins in that class. Students cannot access records while the update runs; **Finish password change** resumes an interrupted update. Give students their class password.
- **Add students manually:** create a class, then enter a name, class and the student's school Google email. The email identifies the account the student must use to sign in. A class is required. Adding the student creates their class-password login before reporting success; bulk imports use the same setup.
- **Edit a student:** teachers can change names and move students between their assigned classes. To claim a student from another teacher, add their email and confirm the move in the dialog. Only a super admin can set a student to **Unassigned**. Email, access status, results and medals are preserved.
- **Manage classes (super admins):** view all classes and choose **Assign teacher** to select an enabled teacher or **Unassigned**. Each teacher, including a super admin, can have multiple classes. Changing an assignment leaves their other classes assigned.
- **Delete a class (super admins):** choose **Delete class** and confirm. All students currently in that class become **Unassigned**, including removal of any other class memberships. Their accounts, results and medals remain, but they cannot sign in until reassigned to a class. Interrupted deletion is marked **Deletion incomplete**; refresh the teacher desk and choose **Finish deletion**. Students cannot be added to a class while it is being deleted.
- **Delete a teacher (super admins):** choose **Delete teacher** beside another teacher and confirm. Their app teacher record and personal teacher rewards are removed, while their classes and students remain. Class teacher assignments are cleared. You cannot delete your own teacher account. Interrupted removal can be resumed with **Finish deletion**.
- **Bulk import students:** create a class, then select **Bulk import**. Choose the class from the dropdown and paste two spreadsheet columns: student name, then student Google email. Select **Review students**, fix any highlighted rows, then confirm the import. A header row is optional.
- **Disable or enable a student:** choose **Disable** or **Enable** beside their name and confirm. Disabling blocks the student across all classes while retaining their results and medals. Adding the same email manually or through bulk import keeps the disabled status.
- **Permanently delete a student:** choose **Delete**, review the student name, email and scope, then select **Delete permanently**. This deletes their profile, all class memberships, enrolment, complete game history and medals. It cannot be undone. Keep the dialog open; if interrupted, the student remains disabled and **Finish deletion** resumes the removal.
- **Compare results:** open **Results**, choose dates and select **Show results**. Then filter by class, students or times table; options, graphs and tables update together. The Got it line graph uses a different colour for each times table, with one point per game. A correct/missed answer chart, student summaries and recent games use the same filters. Select a student name for their detailed history.
- **Open a student’s results:** select **View progress** beside the student. View first-round counts, first-try accuracy, response times, medals and individual game details. Open a game-history row to see each multiplication fact and its retry count.
- **Use a shared classroom device:** students must sign in with their own enrolled account, using Google or a provisioned student app password. Sign out before the next student uses it. Teachers can open **Play**, earn all 12 medals and unlock the trophy using their own account. Only their rewards are saved; teacher games never enter student results or reports.
- **Play at home:** once enrolled in an app class, students sign in with the matching email and student app password, or their school Google account. The **My progress** and **My medals** pages show the same account's history and achievements at school and at home.
- **Read this guide again:** open **Students → Teacher guide · setup & technology**. The in-app guide uses this same README file, so the two copies stay in sync after a site update.

There is no daily play limit. The game rewards practice and confidence, without public leaderboards or comparisons between students.

## Accounts and student records

Students must sign in with an enrolled account in a class to play. They can use Google sign-in or their email and that class's shared password. There are no guest, name-only or automatic practice accounts.

- **Cloud account:** a teacher first enrols the student's school Google email, manually or by pasting spreadsheet rows. The student then signs in through Google or with their provisioned app password and is linked to that existing profile. Students cannot register themselves into a class. Google handles the sign-in; the game does not ask for or store a Google password.
- **Teacher and super admin:** teachers manage only their assigned classes, their students and their results. Super admins can have their own classes plus access to all students, results, class assignments and teacher approvals. Only a project administrator can grant the super admin role; students and teachers cannot promote themselves.

Immediately after the 12th first-round answer or timeout, the app saves the chosen table, game start date/time, first-round finish date/time, **Got it** count, **Not yet** count, answers, timeouts and response times. These two counts always add up to 12 and never include retry attempts. Finishing the retries or quiz updates the same game record with its final finish time, retry attempts and quiz outcome; the first-round snapshot stays unchanged. A student profile holds a name, email, class memberships, account identifier, access status, a password-login readiness flag, summary totals and earned medals. A temporary deletion marker is retained only while a permanent deletion is in progress. Email addresses are used for enrolment matching and shown to approved teachers; they are not copied into each game-result document. The app does not read a student's Gmail inbox or Google Drive files.

Manual setup and spreadsheet imports use the same enrolment records. An existing email in your own class keeps its name, access status, history and medals without duplication. An email already in a different class shows a warning during enrolment. Use **Edit student** for moves between your assigned classes. Adding an existing email opens a separate confirmation dialog to claim that student into one of your classes.

Unassigned students retain their accounts and history but cannot access the game until assigned to a class, either by a super admin or through a confirmed teacher claim. A new student cannot be created without a class, including by a super admin. Disabled students remain disabled on re-import. Imports never remove absent students, and a student being deleted cannot be re-imported until deletion finishes.

First-round results and completed games are saved to the student's Firestore record. Student profiles, results and pending saves are not persisted in browser storage. If the first-round save cannot be confirmed, the next stage waits on the interlude screen with an error and **Retry save**. A failed final save has its own retry button on the results screen. Keep the page open and retry; closing or reloading it loses any unconfirmed result held in memory. Leaving before all 12 flashcards are answered records no first round. Leaving after a confirmed first-round save keeps that dated snapshot, labelled **First round saved**, without counting the game as completed.

Teacher approvals are stored privately in Firestore using a normalised Google email, an enabled flag, a `role` (`teacher` or `superadmin`) and a `classIds` list (initially empty). The legacy `classId` field is retained as `null`. Class records store the matching assigned `teacherEmail`; class creation and reassignment update both records atomically. Only super admins can list or manage other approvals.

Disabling a teacher blocks subsequent database requests and the next sign-in. It does not delete their Google account, class or students. The app prevents changing your own access; a project administrator can recover access through Firebase.

## Technology used

- **HTML:** defines the screens, forms and accessible controls.
- **CSS:** controls the bright colour palette, responsive layout, card flips, card-pile movement and countdown animation. The game follows the device’s reduced-motion preference.
- **JavaScript:** shuffles cards, checks answers, runs timers, records first-round performance and builds reports. It runs directly in the browser without a framework or a build step.
- **Page memory:** holds the current game and loaded records only while the page is open. It is not a persistent backup; saved student records come from Firestore. Google authentication is managed separately by Firebase Authentication.
- **Firebase Authentication:** provides Google account sign-in and provisioned email/password student sign-in. It is separate from the project's teacher-approval list.
- **Cloud Firestore:** stores shared profiles, class names, games, rewards and private move requests. Database security rules enforce access to these records.
- **Google Apps Script:** performs confirmed existing-student moves with owner-authorised Firebase access. Administrator credentials stay out of the browser and source repository.
- **Artwork and fonts:** cartoon cards, the logo and 12 food-shaped medal illustrations are SVG artwork included with the app. Fredoka headings and Nunito body text are bundled locally with their SIL Open Font License files in `assets/fonts/`; the app does not contact a font service.
- **GitHub:** stores the application’s source code. Student records and private credentials do not belong in the repository.
- **GitHub Pages:** is the intended website host for the HTML, CSS and JavaScript. It does not hold the shared student database.

The intended setup uses Firebase's **free Spark plan**, without a credit card or linked billing account, and GitHub Pages from a public source repository. Free usage quotas apply. The technical setup sections below are for the person managing the project; teachers do not need to edit code to run a game or view reports.

## Troubleshooting for teachers

- **Google sign-in is unavailable:** ask the project administrator to check Firebase and the network connection. Signing in is required to play.
- **A school Google account cannot sign in:** the school’s Google administrator may need to allow the application. The project administrator can also check the website’s authorised domain in Firebase.
- **Teacher desk is missing:** check your selected Google account and ask a super admin to approve its exact Google email. Sign out and back in after approval. Teacher access always requires Google sign-in.
- **Results are missing at home:** check that the same enrolled Google account was used and that the game save was confirmed.
- **A save is not confirmed:** keep the results page open, reconnect and select **Retry cloud save**. Closing or reloading the page loses an unconfirmed result.
- **A student does not appear in a search:** the roster loads 100 students at a time. Select **Load more students** to extend the search.
- **A student is told their account has not been added:** check the Google email on the teacher roster. Add that email manually or through **Bulk import**, then have them try signing in again. A name match alone does not grant cloud access.
- **Spreadsheet rows cannot be imported:** copy two columns with the student name first and Google email second. Check the row numbers and errors in the preview. Names must be 1–32 characters. Create a class first if the class dropdown is empty. Repeated emails within the pasted rows are skipped.
- **An import stops partway:** keep the import dialog open and select **Retry import** to continue. If you closed it, paste the same rows again; existing accounts and results will not be duplicated.

Project administrators can find the exact Firebase setup, permissions, hosting instructions and current verification status below. No real student details, account-owner contact information or private access credentials should be added to this public guide.

## Play locally

Serve this folder over HTTP with any static server. For example, if Python 3 is already available:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://localhost:8080`. JavaScript modules need HTTP; opening `index.html` directly as a file is not supported.

Local development still requires Firebase configuration and either an enrolled student account or an approved teacher Google account. Students use Google or their class password. There is no guest-play or browser-storage fallback, and no sample students or fabricated results are seeded.

## Game rules

1. Choose a table from 1–12 and click **Start game**. A **5–4–3–2–1 countdown** runs before the first card's timer begins.
2. The flashcard round contains each multiplier from 1–12 exactly once, shuffled. Each card has five seconds. Enter submits instantly. A wrong answer or timeout flips the card to show the complete equation and correct answer for **three seconds after the flip finishes**, then moves it to **Not yet**. A first-round correct answer goes to **Got it**.
3. If any cards were missed, revisit them without a timer. Type the displayed equation and answer, such as `6 x 4 = 24`. Spaces, case and either `x` or `×` are accepted. A wrong attempt flips the card to reveal the correct equation for one full second after the flip, then flips back. Retry until correct. Correct retry cards disappear; they do not enter the first-round **Got it** pile. That pile is hidden during retries. Attempts count separately for each card. No medal quiz follows a retry round.
4. A perfect 12/12 first round unlocks a separate **Start medal quiz** button. The quiz contains 20 shuffled multiplication equations from the selected table (all 12 facts plus eight random repeats). It has a **single 60-second countdown bar**. Questions appear one at a time; Enter submits instantly. One wrong answer is allowed. A second wrong answer ends the quiz immediately. Finish all 20 within the minute with **19 or 20 correct** to earn the table's medal. Running out of time before finishing fails the quiz, even with 19 answers correct so far.
5. Collect all 12 medals to earn the trophy. Previously earned medals are retained after later unsuccessful games. There is no points system.

Games can be played as often as desired. There is no daily limit, daily recommendation, streak or long-session requirement. A confirmed first-round snapshot is retained even if the player leaves before finishing retries or the quiz; completed games retain their original results, response times, timeouts, retry attempts and quiz outcome. First-round speed averages include five-second timeouts. Reports show first-round Got it and Not yet counts, accuracy by table and individual card results.

Animation respects the device's reduced-motion setting. Game and quiz deadlines continue while the browser tab is in the background; there is no pause advantage.

## Medal collection and visual design

Each table keeps its original medal identifier, so existing achievements are preserved after the visual update. Its collectible has a cartoon food character inside a gold medal frame, connected ribbon tails, a colour and a pun: **Shrimply amazing**, **Orange you smart**, **Grape job**, **You're a-peeling**, **Berry brilliant**, **You're a fun-gi**, **Donut stop learning**, **Taco 'bout smart**, **Pear-fect answers**, **Looking pine!**, **Easy pea-sy**, and **You're one in a melon**. Selecting a table previews its medal. Once earned, the table card shows the full medal and a bold completion tick. Collecting all 12 still earns the trophy.

The interface uses large, dark text, rounded headings, colourful table tiles, a smiling flashcard logo with a gold star and subtle sticker animations. Fruit characters have highlights, clear outlines and expressive faces; medal centres have an opaque cream fill, including uncollected medals. Card questions stay clear and readable, with the existing flipping behaviour. Reduced-motion settings disable decorative movement. The original font copyright notices and licences are preserved in `assets/fonts/fredoka/OFL.txt` and `assets/fonts/nunito/OFL.txt`. Font sources: [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka) and [Nunito](https://github.com/google/fonts/tree/main/ofl/nunito).

## Connect Firebase on the free Spark plan

Use **Cloud Firestore Standard edition** and **Firebase Authentication**. This app does not use Cloud Functions, Cloud Storage, phone authentication, Analytics or any paid-only service. Stay on **Spark** and do not link a billing account or upgrade to Blaze. The published free quotas still apply; requests can be restricted at the quota limit.

1. Create a project in the [Firebase console](https://console.firebase.google.com/) on Spark. Google Analytics is unnecessary and can be disabled during creation.
2. Register a **Web app**. Copy its web configuration into `config.js`. The web API key and app/project identifiers are public configuration. Never put service-account files, admin SDK credentials, OAuth client secrets or private keys into this repository.
3. In **Authentication → Sign-in method**, enable **Google**. Complete the required support email settings in the console, without adding those details to source files.
4. Add your deployed website's hostname to **Authentication → Settings → Authorised domains**. Add `localhost` for local development if needed. School administrators may need to allow the application for managed education Google accounts.
5. Create a **Cloud Firestore Standard edition** database. Choose a suitable location before creating it. Start in production mode, replace its rules with the contents of `firestore.rules`, and publish them. No composite indexes are needed by the current queries.
6. Bootstrap the first super admin in Firestore: create a document in the `teachers` collection whose **document ID is their exact Google email, lowercased**. Set `role` to `superadmin`, `classIds` to an empty array, and the legacy `classId` to `null`. Set `email` to that same address and `enabled` to boolean `true`. Add `createdAt` and `updatedAt` as matching ISO date/time strings, and `invitedByUid` and `updatedByUid` as the string `project-admin` for this console-created approval. Keep the real email in Firebase, never in source code or this guide. Set `publicAppUrl` in `config.js` to the published game address so emailed invitations use that address even when testing locally. No first sign-in or Firebase Authentication UID lookup is needed.
7. The super admin can sign in through Google and add teachers from **Students > Teachers**. New approvals use `role: teacher`, `classIds: []` and `classId: null`. Teachers create their own named classes and choose a password for each before adding students; only super admins manage other approvals or class assignments.

Class documents contain a name and an optional assigned `teacherEmail`. A temporary `deleting` marker blocks new enrolments while class deletion runs. Teacher approval documents can also carry that marker during deletion; the teacher is disabled before their class assignments are cleared and their approval is removed. Removing an app teacher record does not delete a Google account or the separate Firebase Authentication registration.

Teacher approval documents now use Google email addresses as their IDs. If upgrading an older installation that used Firebase UIDs, a project administrator must create the email-based approvals in the console before relying on the updated rules and app. An old UID-based approval does not grant access under the new rules.

Managed education accounts may be asked to select a parent organisation or folder when creating the project. If no parent is available, ask the school's Google Cloud administrator to check which organisation or folder the project should use and whether the account has project-creation permission there. Project creation requires the `resourcemanager.projects.create` permission, commonly provided by the Project Creator role. See [Google Cloud project creation](https://docs.cloud.google.com/resource-manager/docs/creating-managing-projects). Do not switch the project into a different account or organisation without the project owner's approval.

Teachers can read and manage only students whose primary `className` is in their assigned `classIds` and whose class record is assigned to their email. Roster queries include that class constraint; Firestore rules also enforce it for direct profile requests and game history. Super admins have global access.

Teachers can perform an exact-email enrolment lookup containing only an opaque student reference and active flag, to detect duplicate emails. They cannot list enrolments or read student profiles or results outside their assigned classes. Direct **Edit student** moves require both classes to be assigned to the teacher; cross-teacher moves use the explicit claim workflow. A confirmed claim request can bring an existing or Unassigned student into a teacher's assigned class without exposing their previous class's records or password before the move.

Students can read only their own active enrolled records. Password sessions require a matching owner UID and either the legacy administrator claim or teacher-approved password readiness; verified Google sessions can claim their own unbound profile once. An active class with completed password setup is required for either login method. Unassigned students are blocked. Teachers always use Google sign-in, and play with their own rewards rather than a student account.

The browser checks answers and records timings. The rules enforce account access, record shape and bounds; they do not independently recompute correctness or timings. For compatibility with the already deployed database schema, the data adapter retains unused legacy `score` and `bestScore` fields. They are never displayed or used for rewards, reports or game logic. Existing historical records are preserved; no database migration or rule change is required for removing the points feature.

Database saves use atomic transactions and a stable game ID. For student games, the first-round snapshot is saved before the retries or medal quiz can start. Database rules permit that checkpoint to be completed once while preserving its original counts and timestamps; completed game records cannot be edited. Retrying an interrupted save does not double-count the game, summary or medal. A failed save can be retried from the results screen while it remains open. There is no persistent offline queue or device-only history. Reports load saved games from Firestore, and sign-out clears the app’s in-memory record cache.

The home screen displays the signed-in student's earned medals from their Firestore profile, refreshed after a confirmed completed-game save. The app no longer requests or caches a total-points aggregate.

Teacher rosters load 100 students at a time with a **Load more students** button. Search and class filters apply to loaded students; the interface states this. Cloud game history loads 25 games at a time using a cursor. **Load older games** fetches the next page without rereading the previous pages; lifetime summaries and medals remain on each profile. Each student game makes one write after the first round. Completing it updates that same game document and writes the lifetime summary once. A stable game ID and transactions prevent a retry from duplicating either the game or its summary. Lifetime completed-game totals and medals change only on full completion. A signed-in student has one realtime listener for their own enrolment; while connected, disabling or deleting that enrolment ends access in the open app and clears its loaded records. The database blocks subsequent record access and saves even if the browser has not received that notification. There is no polling of game histories.

### Database traffic

Roster pages, class lists, teacher lists and identical game-page queries share a bounded, two-minute in-memory cache. Simultaneous identical requests reuse one promise. This cache is cleared on sign-out or account changes; it never persists student data on the device. Successful writes invalidate the affected data. **Refresh** on the teacher desk, **Refresh** in student history and **Refresh results** request current data explicitly. Changes made by another teacher may take up to two minutes to appear through normal navigation unless refreshed.

Game pages contain at most 25 records per request, compared with the previous 100. Student history and reports load older pages only when requested. Reports fetch game history only after **Show results**; changing the class, students or times table then filters the loaded data without another request. Supporting those dependent options still requires a dated page for every loaded roster student; it does not query students whose roster pages have not been loaded. Narrow dates and load extra roster/history pages only when needed. Existing game documents contain card details, so each fetched game still transfers those details; the web client cannot project only selected fields from these documents.

Save and enrolment transactions return their updated profile directly rather than reading it again after commit. Re-importing an unchanged student does not write the same class membership again. Duplicate class names are rejected and unchanged access settings avoid unnecessary writes. Student games need one write after the first round and two on completion, with idempotent retry protection. Teacher games skip these saves; only a newly earned medal writes their separate reward record. A duplicate medal save reads its existing reward record without writing it again. Roster queries are split into groups of eight assigned classes to stay within rule lookup limits; those grouped queries merge into one 100-student page. No game-history polling, points aggregates or additional realtime listeners were added. The student's access-revocation listener stays active while signed in. Firestore security-rule lookups, transaction retries and listener reconnects can add reads beyond the app's direct queries; these optimisations reduce usage without guaranteeing a quota allowance. See [Firestore query best practices](https://firebase.google.com/docs/firestore/best-practices) and [Firestore read billing](https://firebase.google.com/docs/firestore/pricing).

References: [Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [Firestore free quotas](https://firebase.google.com/docs/firestore/quotas), [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin).

## Student email and password setup

Students enter their enrolled email and **Class password** in **Account > Student sign-in**. Google sign-in remains available for enrolled students whose school allows it. Teachers always use Google sign-in. There is no public student signup form. A class is required for new students. Existing Unassigned students cannot access the game until a super admin assigns them to a class.

Enable **Authentication > Sign-in method > Email/Password** in Firebase, with email-link sign-in left off, and publish the matching `firestore.rules`. Firebase Authentication checks the password. Database access additionally requires an active enrolment, matching owner UID, login readiness and the current password version for an active class. Old password sessions are blocked after a class password change or transfer. The shared password does not verify control of a student's mailbox.

Each class has its own password, set when creating it. Class password fields show the characters as you type, including student sign-in. Firebase Authentication requires at least six characters; the app has no additional password complexity requirements. Teachers can see and change passwords only for their assigned classes; super admins can manage all classes. Passwords are private `classPasswords` documents, never public configuration, student records or browser storage. The app retains a bounded page-session cache, cleared on account changes and sign-out. Immutable historical versions allow recovery of interrupted changes and reassignment of a formerly Unassigned student. Students cannot read password documents.

Manual adds and bulk imports create or sign in to the student's Authentication account in a separate in-memory session, leaving the teacher signed in. The app binds its UID and readiness together with the enrolment before reporting success. Existing students keep their UID, results and medals. Teachers can use **Edit student** to transfer an existing student between their assigned classes. When adding an email already enrolled anywhere in the app, a teacher can explicitly claim the student into one of their assigned classes, including Unassigned students. Transfers update the student's app password to the destination class password.

Changing a class password updates its students' Authentication passwords, including disabled accounts, and their private credential references. Keep the dialog open until complete. An interrupted change leaves student access blocked and can be continued with **Finish password change**. This does not change Google account passwords or erase results. An existing login whose password cannot be recovered requires administrator repair; the app reports the conflict rather than claiming success.

For administrator repairs, copy `scripts/provision-student-passwords.cjs` into a private authorised administrator folder containing `firebase-admin`, outside the published website:

```sh
node provision-student-passwords.cjs --project=YOUR_FIREBASE_PROJECT_ID --missing-only
node provision-student-passwords.cjs --project=YOUR_FIREBASE_PROJECT_ID --missing-only --apply
```

Preview changes no records. Apply asks for `REPAIR`, then uses each student's existing class password from private configuration. It preserves Authentication UIDs, Google sign-in providers, progress and medals. Teacher approvals, inactive/deleting profiles, Unassigned students and identity conflicts are skipped. `--email=student@school.example` targets one student; without `--missing-only`, the script resets all selected eligible accounts to their own class passwords. It never prints passwords or account details. No global student password is used.

## Student access and deletion

Teachers can disable, enable or delete students in their assigned classes; super admins can do so globally. Legacy students with multiple memberships require a super admin for management. Disabling atomically sets the profile and enrolment inactive; the student cannot sign in to the game or read or save results. Their Google account remains unchanged. Existing profiles without an explicit access flag are treated as active. Re-enabling restores access to the same results and medals.

Permanent deletion first disables access and marks the profile as being deleted. This prevents new games, re-enabling and imports from adding records while deletion runs. The app deletes **all** game documents in batches of 100, including records older than the reporting limit, then atomically removes the profile and enrolment. The final profile removal is not reported as successful until the database confirms it. If a request fails, keep the dialog open and retry, or use **Finish deletion** from the roster. Partial deletion is irreversible and cannot be cancelled into an active account.

The in-app deletion removes the student's Firestore game data. The browser cannot administer other users' Firebase Authentication accounts: a minimal Google sign-in registration may remain there. A project administrator must remove that separate entry from **Firebase Authentication → Users** if it also needs to be erased. No administrator credentials are placed in the app. A later teacher enrolment of the same email creates a new student profile without the deleted history.

Deploy the matching `firestore.rules` before using these controls. The rules allow deletion only to approved teachers, require a disabled deletion marker before game deletion, and require the enrolment and profile to be removed together. Students cannot grant or restore their own access or delete records.

## Teacher results reports

Teacher accounts see **Students**, **Results**, **Play** and **My medals**. They play the same flashcards, retries and medal quiz as students, with persistent medals and a trophy. Only teacher rewards are stored, in separate `teacherRewards` documents; their first rounds and completed games are not stored, and they are not added to student rosters or reports. **Results** loads 100 roster entries at a time; use **Load more students** to include further entries. The student picker supports search, multiple selections, select all and clear selection within the chosen class. Disabled students remain available for reporting until permanently deleted.

Reports start with the last 30 calendar days. Choose dates, then select **Show results**. To support dependent filters, the app queries up to the latest 25 games **within those dates for each loaded roster student**, with at most four simultaneous requests. Class, student and times-table filters then update immediately in page memory, without another database request. Each dropdown offers options matching the other active filters; counts identify matching students or games. Selected options remain available to clear if they have no matches. Changing dates or loading more roster students requires **Show results** again. **Refresh results** reloads the date range, and **Clear filters** restores the default selection and dates. A notice identifies when older games may be available. **Load older games** adds the next 25 for matching students, using cursors; the filters and graphs then include those extra records. Narrowing dates also limits what is fetched. Opening Results does not query game histories until requested. Errors identify students whose results could not be loaded; their records are excluded from charts and totals.

**Got it by times table** shows a different coloured line for each times table played in the selection. Colours stay consistent when filters change. Each point is one game's first-round Got it count out of 12, plotted at its game date and time, without daily averaging. With multiple students selected, their games share each table's line; hover over a point to identify the student and date, or expand **View games in this graph** for the same records in a table. Each recent-game row also shows its exact Got it and Not yet counts, game date/time, first-round finish date/time when recorded, and completion status. Retry attempts never alter these counts. Saved first rounds remain in this report even when the rest of a game was not finished. Older completed records without an explicit snapshot use their recorded initial-correctness flags; an earlier first-round finish time is not invented.

The answer chart counts initial correct answers versus missed or timed-out answers; retry answers do not change that breakdown. Graph data is also available in tables. Summary statistics distinguish saved first rounds from fully completed games; medal counts show current lifetime totals. Recent games lists the newest 100 games from the loaded selection, with links to individual student histories. Days without games are not shown as zero results. Date boundaries and daily groups use the teacher's browser time zone. The student picker closes on outside click, Escape or when keyboard focus moves away. Long student lists scroll inside the dropdown, and native select fields retain their built-in scrolling and keyboard controls. The From and To date fields are grouped side by side. Account and history chevrons use centred SVG icons. Sign-in errors stay visible inside the Account dialog until the next attempt or until it closes.

## Import students from a spreadsheet

1. Create the destination class from **Students > Add a class** and choose its shared password.
2. In the spreadsheet, arrange two columns: **Student name**, then **Student email**. Use the Google email each student will sign in with. Names are limited to 32 characters.
3. Select the cells and copy them. The header row is optional. Blank rows and unused trailing columns are ignored. Comma-separated rows, including quoted names, are also accepted.
4. Open **Bulk import**, choose the destination **Class** from the dropdown, and paste the rows.
5. Select **Review students**. The app checks enrolment references, with at most four lookups at once. Fix invalid rows using **Edit rows or class**. Existing emails default to **Skip**; choose a destination and **Move student**, or **Select all to move**, for the existing students you want to claim. Repeated emails within the paste are skipped after the first valid row.
6. Confirm the displayed new-student and move counts. Keep the dialog open while progress is shown. **Retry import** resumes a partial import without recreating profiles or erasing progress. If an email was enrolled after the preview, a move dialog lets you confirm a destination or skip that row.

Example columns (use actual student Google emails only in the app, never in this repository):

| Student name | Student email |
| --- | --- |
| Alex | alex@school.example |
| Sam | sam@school.example |

Nothing is saved until the teacher confirms the preview. Pasted rows and the import draft are held only in page memory and are cleared when the dialog closes. New students use the same atomic Firestore enrolment transaction as manual setup; confirmed moves use the owner-run helper. Matching emails in the same class retain their name, access status, results and medals. Existing emails appear as conflicts in the import preview, defaulting to **Skip**. Choose **Move student** and a destination class per row, or use **Select all to move** and then adjust individual rows. Confirming the import authorises only the listed moves. New students are created normally; existing students retain their original names, login IDs, progress and medals. Disabled accounts stay disabled. Repeating an import does not duplicate accounts or remove students who are absent from the pasted rows. No student invitations are emailed.

The app requests only ordinary Google sign-in information. Spreadsheet import does not connect to Google Classroom, Google Sheets, Drive or Microsoft accounts, and needs no additional Google API permissions. School administrators may still need to allow Google sign-in to this app.

## Publish to GitHub Pages

The project is hosted at [Multiplication Masters](https://markyf81-wq.github.io/multiplication-masters/), with its public [source repository](https://github.com/markyf81-wq/multiplication-masters). Student and teacher records are stored in Firebase, not GitHub.

Once source publication is authorised, enable **Settings → Pages → Deploy from a branch**, select the approved branch and the repository root, and save. This is a buildless static site. `.nojekyll` prevents unnecessary Jekyll processing, and relative URLs support the repository's Pages subdirectory. GitHub Pages serves the code; it does not store student results.

Add the resulting Pages hostname to Firebase's authorised domains. Do not put student records, exported reports, personal account details, private links or credentials into Git. Keep local data exports outside the published source. No GitHub Actions workflow or package installation is required.

## Source map

- `index.html`: app shell and accessible dialogs.
- `styles.css`: responsive layout, card flips, pile movement and countdown animation.
- `src/game.js`: shuffle, answer matching, frozen first-round snapshots and game records.
- `src/app.js`: screens, timers, interaction and reports.
- `src/store.js`: authenticated database access and temporary page-session state; no browser persistence for student records.
- `src/firebase.js`: lazily loaded Firebase Authentication and Firestore adapter.
- `src/student-logins.js`: isolated student login creation and class-password updates.
- `src/medals.js`: the 12 original cartoon medal illustrations, colours and pun labels.
- `assets/logo.svg`: original cartoon flashcard logo; `assets/icon.svg` is the matching browser icon.
- `assets/fonts/`: bundled Fredoka and Nunito fonts with their original licences.
- `src/results.js`: teacher report filters, date-range queries, summaries and accessible SVG charts.
- `src/guide.js`: displays the same README safely inside the teacher guide, without executing embedded HTML.
- `src/student-import.js`: spreadsheet row parsing, optional headers, validation and duplicate detection.
- `src/import-plan.js`: bounded existing-email lookups and explicit per-row import/move decisions.
- `src/student-claims.js` and `src/student-claim-dialog.js`: confirmed student moves and private result notifications.
- `server/student-claims/`: owner-run Apps Script helper; deployed separately from the website.
- `src/class-admin.js`: student editing, class assignments and confirmed teacher/class deletion.
- `src/student-profile.js`: shared class labels and Unassigned filtering.
- `config.js`: public Firebase web app configuration and published invitation URL; it contains no administrator credentials or account-owner email.
- `firestore.rules`: cloud access rules, published separately in Firebase.

## Verification status

The public Firebase web configuration, Google and Email/Password sign-in, and GitHub Pages hosting are configured. Normal new students receive password access automatically using their selected class password. The multiple-class, class-password and teacher-reward changes require the class-password migration, matching Firestore rules and matching website deployment. Cross-teacher claims additionally require the owner-run helper deployment described below. Source edits alone do not activate that helper.

JavaScript syntax checks passed. A focused suite of 80 checks passed against isolated Firebase Auth and Firestore emulators using fabricated accounts only, covering multiple-class isolation and pagination, automatic student login creation, per-class password changes and interrupted updates, super admin transfers, blocked Unassigned access, and teacher medals reloading without creating student game records. Eleven additional migration checks passed, including password preservation, removal of the global setting, retained UIDs/history/medals and safe reruns. The own-class transfer fix additionally passed 18 focused Auth/Firestore emulator checks covering moves across three assigned classes, blocked foreign-class transfers, destination passwords, and retained UIDs, history and rewards. The student-claim and import changes passed 40 focused checks against isolated Firebase emulators using the helper's actual REST code, plus two bounded-import checks. These cover confirmed cross-teacher moves, blocked student/unapproved/disabled accounts, destination passwords, retained progress, resumable failures, class reassignment, disabled students and request cleanup. The Google Apps Script helper has been authorised and deployed. A harmless POST with an empty request ID confirmed that its public endpoint responds; no live student move was performed. The production browser move workflow remains to be checked with an intended transfer. Live browser sign-in, visual layout and full game regression checks remain separate from these checks.

## Upgrading teacher access roles

The access model changed from shared teacher administration to class-scoped teachers so each teacher sees only their own students. The project administrator grants the first super admin privately in Firebase; never put a real teacher email in public source.

1. In the authorised administrator Cloud Shell folder containing `firebase-admin`, copy `scripts/migrate-teacher-access.cjs` and the matching `firestore.rules`.
2. Run `node migrate-teacher-access.cjs --project=YOUR_FIREBASE_PROJECT_ID` to preview. Enter the existing teacher email to promote when prompted. The script preserves all class assignments, student records and game history.
3. After approval, run the same command with `--apply` and confirm `MIGRATE`. Existing class assignments become teacher `classIds` lists; teachers without assignments receive an empty list. Only the selected teacher is newly promoted to super admin.
4. Publish the matching rules and deploy the matching app together. An older app expects global teacher queries and cannot operate correctly with the new restricted rules. Have teachers sign out and in to load their role and assignment.

For a student login diagnosis, run the migration script with `--inspect-only`. Enter the student email interactively; the output reports enrolment, account-enabled, password-provider, password-claim and UID-link status without printing student details or changing data. An active class with a configured password is also required for student access.

The current focused verification scope is listed above. No browser layout or full game regression checks were included.

## Upgrading to per-class passwords

Existing installations must run `scripts/migrate-class-passwords.cjs` with the project owner's authorised administrator credentials before deploying the matching rules and app. Use a private working folder containing `firebase-admin`:

```sh
node migrate-class-passwords.cjs --project=YOUR_FIREBASE_PROJECT_ID
node migrate-class-passwords.cjs --project=YOUR_FIREBASE_PROJECT_ID --apply
```

Preview changes no records. Apply asks for `MIGRATE`, creates independent private password configurations for existing classes using their current password, records each student's credential reference, preserves every teacher's class assignments, and removes `settings/studentLogin`. No Authentication password, game or medal changes during migration. Teachers can then choose different passwords per class. Existing Unassigned students retain a private recovery reference but cannot access records until assigned to a class. Finish any class deletion or password update first; the script refuses concurrent changes and installations requiring more than 450 writes.

Publish the matching Firestore rules and deploy the matching app in the same maintenance window. Older source and rules do not support this schema. Teachers should sign out and back in after the update. The migration and rules require project-administrator access; teachers do not need terminal access for normal class/password management.

## Claiming existing students

Adding an existing email opens **Student already enrolled**. Choose a destination class and confirm **Move student**, or skip. The existing student name, Authentication UID, results, medals and enabled/disabled status are retained. Their app password changes to the destination class password. The old class loses access after the move. A claim never gives the teacher the other class's password or a list of its students. Teacher accounts cannot be claimed as students.

Cross-teacher claims need the small owner-run Google Apps Script helper in `server/student-claims/`. Firebase authorises a private `studentClaims` request when the teacher confirms. The browser sends only its opaque request ID to the helper, then waits for the result in Firestore. No Firebase ID token or student details are placed in the helper URL or browser request. The helper rechecks the teacher account, approval and destination assignment, resets that one student's Authentication password, then atomically changes membership and confirms completion. Google sign-in providers are unchanged. Student data stays in Firebase; no spreadsheet is used.

Interrupted moves retain a pending marker and can be resumed by adding/importing the same student again and choosing the same class. Student record access is blocked while the move is pending. A later confirmed claim can finish a stuck move into another valid class. Deleting a student also removes their private move-request metadata. Requests contain opaque student/teacher identifiers and class IDs, without names, email addresses or passwords.

The helper uses [Apps Script web app deployments](https://developers.google.com/apps-script/guides/web) and the project owner's Google OAuth permission for Firestore and Firebase Authentication. It has no service-account key in source or browser configuration. Apps Script has [daily execution and URL Fetch quotas](https://developers.google.com/apps-script/guides/services/quotas); claims stop or wait if those limits are reached. Teachers and students do not authorise a new Google scope to use the game. The Firebase project stays on Spark.

### Helper setup (project administrator)

1. Create a standalone Apps Script project in the Firebase project owner's Google account. Copy `server/student-claims/Code.gs` and `appsscript.json` into it. Keep the same script project for later updates so its execution lock covers all helper deployments.
2. In **Project Settings > Script properties**, set `FIREBASE_PROJECT_ID` to your Firebase project ID. Keep administrator configuration in that project, rather than adding account-owner details to this repository.
3. Deploy as a web app, executing as the deploying owner and available to anyone. Approve the owner-only Google permissions for external requests and Cloud APIs. The public handler accepts an opaque request ID; it cannot accept an email, password, destination class or arbitrary API operation. Its authority comes from the authenticated immutable Firestore request and fresh permission checks.
4. Put the public `/exec` URL in `studentClaimEndpoint` in `config.js`. Publish the matching Firestore rules and website together. No extra teacher or student Google consent is required.
5. Future code updates must create a new script version and update the existing deployment. The source alone does not change the deployed helper. Browser-only source deployment cannot activate cross-teacher claims until this helper is configured.
