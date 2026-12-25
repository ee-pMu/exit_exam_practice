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
- **Report a problem with a question.** Sends it by email if the department has set an address, otherwise copies the report.
- **Progress.** Mock exam score history, accuracy per section, a review of every finished round, and a file to move progress to another device.
- **Guide.** `guide.html` shows students how to use the site, with pictures.
- **Tutorial and demo round.** Shown on the first visit, and open at any time from the start screen.
- **Offline.** After the first visit the site works without a connection and can be installed like an app.
- Pictures in questions (select one to enlarge it), formulas, an on-screen scientific calculator, a formula sheet, three looks, larger text, keyboard shortcuts (A to D, Enter, arrow keys), and a phone layout.

## Who runs it

The Electrical Engineering Department chooses which student IDs can sign in and which questions are on the site. How to do that is explained in the department guide, a separate document that the department keeps; it is not part of this site.

The question bank in `bank/` is encrypted. The student IDs are never stored in readable form.

## Running it locally

Serve the folder with any static web server, for example `python3 -m http.server`, and open the address it prints. Opening `index.html` straight from the disk does not work, because browsers block loading the bank that way.

## Tests and changes

`npm install`, then `npm test` checks the whole site in a real browser with a made-up bank (`tests/`). GitHub runs the same check after every change, in the engines behind Chrome, Edge, Firefox and Safari (`.github/workflows/test.yml`).

After adding, removing or renaming a file, run `node tools/make-sw.js` so the offline copy lists the right files. Changes are listed in `CHANGELOG.md`; the version number is in `lib.js`.

## Credits

Fonts are bundled under the SIL Open Font License. Formulas are typeset by KaTeX (MIT licence, in `vendor/katex`).
