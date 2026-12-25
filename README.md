# EE Exit Exam Practice

A practice site for Electrical Engineering students at Prince Mohammad Bin Fahd University to prepare for the exit exam at home. It is the home version of the department's mock exit exam and reads the same question bank file.

It is a static site: there is no server. Everything runs in the student's browser, and their progress is stored on their own device only.

## What students get

- **Sign-in with a student ID.** Only IDs the department selected can open the questions.
- **Mock exam.** Timed, with the real exam's section weights (Circuits 25%, Electronics 25%, Signals and Systems 20%, Electromagnetics 15%, Digital Systems 15%). One question at a time, back and forward, flag for later, answered and remaining counts. At the end: score, pass or fail, section scores, pacing feedback, and every question with the right answer and an explanation.
- **Practice by section.** No timer; the answer and an explanation appear after each question. New questions and earlier mistakes come first.
- **Practice by topic.** When the bank has an `outcome` column, each topic gets its own button with the student's score in it.
- **Review my mistakes.** A missed question comes back after 1 day, then 3, then 7, until it is answered right each time.
- **What to do next.** A short plan on the start screen: what is due, the weakest section and topic, when to take a mock exam.
- **Saved questions and notes.** Save a question, write a note on it, print the list to take to a lecturer.
- **Report a problem with a question.** Opens an email to the department if `bank/settings.json` gives an address, otherwise copies the report.
- **Progress.** Mock exam score history, accuracy per section, a review of every finished round, and a file to move progress to another device.
- **Tutorial and demo round.** Shown on the first visit, and open at any time from the start screen.
- **Offline.** After the first visit the site works without a connection and can be installed like an app.
- Pictures in questions (select one to enlarge it), formulas, an on-screen scientific calculator, a formula sheet, three looks, larger text, keyboard shortcuts (A to D, Enter, arrow keys), and a phone layout.

## For the department

Open `manage.html` on the site (the department page). It works on your computer only; nothing is uploaded from it.

1. **Question bank.** Choose your bank file, or press **Open what is on the site now** and enter the department password; that loads the questions and the current list of student IDs. To add a picture to a question, press **Add picture** next to it and choose an image. Save the bank as a ZIP to keep an editable copy; the same ZIP loads into the mock exam app.
2. **Students.** Add or remove student IDs one at a time, paste a list, or choose a list file. The page shows what changed compared with the site.
3. **Make the files.** Enter the department password (at least 12 characters), save `access.json` and `bank.enc`, then upload both into the `bank` folder of this repository (Add file, Upload files, Commit changes). The site updates in a minute or two.

Each time the files are made, the bank gets a new lock, so a removed ID stops working once the new files are on the site. Only people who can commit to this repository can change who has access, and only people with the department password can read the ID list.

### Question bank format

The same as the mock exam app (see `BANK_FORMAT.md` in that repository): a CSV file, or a ZIP holding one CSV and the pictures it names.

`section,points,question,option_a,option_b,option_c,option_d,correct` and then, optionally, `image,outcome,explanation,practice`.

Points are 1, 2 or 4. Pictures are PNG, JPEG, GIF or WebP, up to 2 MB each, one per question. Formulas go between dollar signs, for example `$V = IR$`. On this site every question is used for both mock exams and practice, so the `practice` column is ignored. `bank/template.csv` is a small example.

### Other files in `bank/`

- `formulas.txt`: the formula sheet students can open. Plain text with `$...$` formulas. Delete the file to hide the button.
- `settings.json`: `{ "reportEmail": "name@example.edu" }` sends "Report a problem" to that address. Leave it empty to have students copy the report instead. Remember that this file is public.
- If `access.json` is removed, the site opens without sign-in and reads `bank/bank.zip` (or `bank/questions.csv`) as an open bank.

## How the sign-in protects the questions, and its limit

The bank file is encrypted (AES-256-GCM). The key that opens it is stored once per selected student, itself encrypted with a key derived from that student's ID (PBKDF2-SHA256, 600,000 rounds). The IDs are never stored in readable form: the list is kept encrypted under the department password, so the department page can open it again.

There is no server, so the student ID is the only secret. A student who shares their ID shares access, and someone who knows how IDs are numbered could try many of them until one works. The department password has the same kind of limit: choose a long one, because anyone can download the encrypted files and try guesses. This keeps out casual visitors and search engines; it is not as strong as a login with a password checked by a server.

## Running it locally

Serve the folder with any static web server, for example `python3 -m http.server`, and open the address it prints. Opening `index.html` straight from the disk does not work, because browsers block loading the bank that way.

## Tests and changes

`npm install`, then `npm test` checks the whole site in a real browser with a made-up bank (`tests/`). GitHub runs the same check after every change, in the engines behind Chrome, Edge, Firefox and Safari (`.github/workflows/test.yml`).

After adding, removing or renaming a file, run `node tools/make-sw.js` so the offline copy lists the right files. Changes are listed in `CHANGELOG.md`; the version number is in `lib.js`.

## Credits

Fonts are bundled under the SIL Open Font License. Formulas are typeset by KaTeX (MIT licence, in `vendor/katex`).
