# DPS.guide

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](package.json)
[![Platforms](https://img.shields.io/badge/Platforms-PWA_%7C_Android_%7C_iOS-0E8A16?style=flat-square)](#πλατφόρμες)
[![Vault](https://img.shields.io/badge/Vault-AES--256--GCM-5319E7?style=flat-square)](#αποθήκευση-και-προστασία-δεδομένων)
[![AI](https://img.shields.io/badge/AI-Ollama_%7C_Gemini_BYOK-4285F4?style=flat-square)](#ai-και-ιδιωτικότητα)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Discussions](https://img.shields.io/badge/GitHub-Discussions-6E5494?style=flat-square&logo=github)](https://github.com/train-cell/DPS.guide/discussions)

**Γλώσσα / Language:** 🇬🇷 Ελληνικά | [🇬🇧 Read in English](README.en.md)

Το DPS.guide είναι τοπικός βοηθός μελέτης για μαθήματα σε **Open eClass** και **Moodle**. Συγχρονίζει μαθήματα και αρχεία στη συσκευή, δημιουργεί χάρτη ύλης και οδηγούς μελέτης, υποστηρίζει πρόοδο, πρόγραμμα, υπενθυμίσεις και συνομιλία με tutor. Δεν απαιτεί λογαριασμό DPS.guide ή κεντρικό server.

## Πλατφόρμες

| Πλατφόρμα | Εκτέλεση | Σημειώσεις |
| --- | --- | --- |
| Windows / macOS | Browser/PWA μέσω `localhost` | Τοπικός bridge για LMS και AI. Το Ollama λειτουργεί μόνο στον ίδιο υπολογιστή. |
| Android | Capacitor app (debug APK) | Απευθείας σύνδεση με LMS, κρυπτογραφημένο τοπικό vault και native ειδοποιήσεις. |
| iPhone / iPad | Capacitor app (unsigned IPA) | Sideload και τοπική υπογραφή. Δεν απαιτείται εγκατάσταση CA. |

Τα δεδομένα είναι ανεξάρτητα ανά εγκατάσταση και συσκευή. Δεν υπάρχει αυτόματος συγχρονισμός μεταξύ συσκευών. Η PWA ανοίγει μόνο στον υπολογιστή που την εκτελεί· για χρήση από κινητό εγκατέστησε την Android ή iOS εφαρμογή. Ο browser κρατά αξιόπιστες υπενθυμίσεις μόνο όσο η εφαρμογή παραμένει ενεργή· οι native εφαρμογές μπορούν να προγραμματίζουν τοπικές ειδοποιήσεις στο παρασκήνιο. Εκεί, αφού δώσεις άδεια, οι υπενθυμίσεις ενημερώνονται αυτόματα όταν αλλάζει το πλάνο ή οι ρυθμίσεις.

### Χρήση χωρίς σύνδεση

Οι native εφαρμογές περιέχουν όλα τα αρχεία τους. Η production PWA αποθηκεύει στην πρώτη επίσκεψη όλες τις οθόνες, το τοπικό OCR και την προβολή PDF (περίπου 20 MB) και μετά ανοίγει χωρίς σύνδεση. Αν ο browser έχει ενεργή εξοικονόμηση δεδομένων, τα αρχεία OCR/PDF κατεβαίνουν στην πρώτη χρήση τους. Ο συγχρονισμός LMS και το Gemini χρειάζονται πάντα δίκτυο· στην PWA, κάθε κλήση LMS ή AI χρειάζεται και τον τοπικό server ανοιχτό.

## Υποστηριζόμενα LMS

- **Open eClass:** τυπική σύνδεση με όνομα χρήστη και κωδικό, εύρεση μαθημάτων και συγχρονισμός υλικού.
- **Moodle:** τυπική σύνδεση και ανάγνωση μαθημάτων/πόρων. Προαιρετικά υποστηρίζεται Web Services token. SSO-only και ιδιοταγείς ροές σύνδεσης δεν υποστηρίζονται και εμφανίζουν σαφές σφάλμα.
- Άλλα ιδρύματα εμφανίζονται ως μη υποστηριζόμενα, εκτός αν το URL τους αναγνωρίζεται ως τυπικό Open eClass ή Moodle.

- Προεπιλεγμένα τα διαπιστευτήρια LMS κρατούνται μόνο στη μνήμη για την τρέχουσα συνεδρία. Αποθήκευση στο vault για μελλοντικό συγχρονισμό γίνεται μόνο με ρητή επιλογή χρήστη και μπορεί να ανακληθεί οποιαδήποτε στιγμή από τις Ρυθμίσεις.
- Τα διαπιστευτήρια δεσμεύονται στο συγκεκριμένο HTTPS origin, base path, connector, ίδρυμα και προφίλ· αλλαγή URL ή ιδρύματος απαιτεί νέα σύνδεση και απομονώνει πλήρως τα δεδομένα ανά προφίλ.
- Στις ανακατευθύνσεις προς άλλο origin αφαιρούνται οι κεφαλίδες διαπιστευτηρίων και τα cookies του LMS.
- Αν το LMS επιστρέψει σελίδα HTML αντί για αρχείο (συνήθως λήξη συνεδρίας), η λήψη απορρίπτεται και το ήδη αποθηκευμένο αρχείο δεν αλλάζει.
- Αν μαθήματα παλαιότερης έκδοσης δεν αντιστοιχίζονται με βεβαιότητα σε LMS, η εφαρμογή ζητά επιβεβαίωση. Μέχρι να απαντήσεις, δεν συγχρονίζονται.

Για ορισμένα Moodle downloads, το LMS απαιτεί το token στο προσωρινό URL λήψης. Το token δεν αποθηκεύεται στο ευρετήριο της εφαρμογής, όμως ο Moodle server ή ενδιάμεσο proxy ενδέχεται να καταγράψει το URL.

## AI και ιδιωτικότητα

- Μπορείς να χρησιμοποιείς τις βασικές λειτουργίες χωρίς AI.
- **Ollama:** εκτελείται τοπικά στον ίδιο υπολογιστή Windows/macOS. Δεν είναι διαθέσιμο στις native εφαρμογές.
- **Google Gemini:** χρειάζεται δικό σου API key. Η αποστολή υλικού απαιτεί opt-in για κάθε μάθημα και επιβεβαίωση πριν από κάθε νέα, μη αποθηκευμένη δημιουργία. Η οθόνη επιβεβαίωσης δείχνει το περιεχόμενο που πρόκειται να σταλεί στην Google. Ισχύουν επίσης οι όροι και οι πολιτικές διαχείρισης δεδομένων του παρόχου.
- Η εξαγωγή κειμένου και το OCR PDF γίνονται τοπικά. Σαρωμένα PDF αναγνωρίζονται με τοπικά μοντέλα ελληνικών και αγγλικών.

## Πακέτα καρτών

Στον οδηγό κάθε ενότητας, το εργαλείο «P2P Decks» ανταλλάσσει πακέτα καρτών με συμφοιτητές. Όσα εισάγεις αποθηκεύονται στο vault και εμφανίζονται στα «Τα πακέτα μου». Οι απαντήσεις σου ενημερώνουν την επανάληψη Leitner του μαθήματος.

## Αποθήκευση και προστασία δεδομένων

Το vault κρυπτογραφεί τα δεδομένα και τα αρχεία μαθημάτων με AES-256-GCM πριν αποθηκευτούν στο IndexedDB ή στον ιδιωτικό χώρο της native εφαρμογής. Στα νέα vaults, το κλειδί προστατεύεται με PBKDF2-HMAC-SHA256 600.000 επαναλήψεων. Απαιτείται master password τουλάχιστον 12 χαρακτήρων. Ο master password δεν αποθηκεύεται.

Κατά την αρχική ρύθμιση δημιουργείται recovery key και εμφανίζεται για φύλαξη. Αποθήκευσέ το χωριστά και με ασφάλεια· είναι εναλλακτικός τρόπος ξεκλειδώματος. Τα encrypted backups χρησιμοποιούν ξεχωριστό password και επαναφέρονται μόνο σε καθαρή εγκατάσταση. Η επαναφορά backup είναι ο χειροκίνητος τρόπος μεταφοράς δεδομένων ανάμεσα στις συσκευές. Τα βιομετρικά κλειδιά δεν μπαίνουν στο backup. Τα υπάρχοντα vaults και τα παλιότερα backups παραμένουν συμβατά. Η επαναφορά ελέγχει ολόκληρο το backup πριν γράψει οτιδήποτε.

Αν στο iOS βρεθεί και δεύτερο vault από παλαιότερη εγκατάσταση, οι Ρυθμίσεις προσφέρουν ανάκτηση όσων λείπουν με τον κωδικό εκείνου του vault. Κανένα τρέχον αρχείο δεν αντικαθίσταται και τα παλιά αρχεία παραμένουν στη συσκευή.

Στα native apps, τα credentials και τα API keys φυλάσσονται στο Keychain/Keystore, τα αρχεία μένουν στον ιδιωτικό χώρο της εφαρμογής και τα cloud/device backups εξαιρούνται. Στο iOS, τα secrets είναι `ThisDeviceOnly` και το iCloud Keychain sync είναι απενεργοποιημένο. Προαιρετικά μπορείς να ενεργοποιήσεις Face ID, Touch ID ή Android biometrics· το master password και το recovery key παραμένουν διαθέσιμα. Στον browser, το vault κλειδώνει όταν η εφαρμογή περάσει στο παρασκήνιο.

Η κρυπτογράφηση προστατεύει τα δεδομένα σε ηρεμία. Όταν το vault είναι ξεκλείδωτο, η εφαρμογή χρειάζεται το κλειδί στη μνήμη της συσκευής· η προστασία αυτή δεν καλύπτει μολυσμένο ή παραβιασμένο λειτουργικό, κακόβουλες επεκτάσεις browser, καταγραφή πληκτρολόγησης ή φυσική πρόσβαση σε ξεκλείδωτη συσκευή. Το προαιρετικό CLI είναι ξεχωριστό εργαλείο και αποθηκεύει αρχεία χωρίς το vault.

### Διαγνωστικά

Τα διαγνωστικά συμβάντα μένουν στη μνήμη της συσκευής και δεν αποστέλλονται πουθενά. Καταγράφονται μόνο πεδία από αυστηρή λίστα επιτρεπόμενων· όλα τα άλλα αντικαθίστανται με `[REDACTED]`. Η εξαγωγή τους γίνεται μόνο με δική σου ενέργεια και παράγει μη κρυπτογραφημένο κείμενο.

### Τοπικός bridge του browser

Η PWA χρησιμοποιεί τοπικό bridge για αιτήματα προς LMS και AI. Ο server ακούει μόνο στο loopback (`127.0.0.1`), απαιτεί pairing code που εμφανίζεται στο terminal και δημιουργεί νέο κωδικό σε κάθε επανεκκίνηση. Χρησιμοποίησε τον κωδικό μόνο στον browser και στον υπολογιστή που εμπιστεύεσαι· αν εκτεθεί, κλείσε και ξανάνοιξε τον server. Τα αιτήματα προς LMS απαιτούν HTTPS· HTTP επιτρέπεται μόνο για Ollama στο localhost. Το bridge δεν είναι server για πρόσβαση κινητού μέσω Wi-Fi.

### Αναφορά ευπαθειών

Μην δημοσιεύεις passwords, API keys, recovery keys, pairing codes, πραγματικά δεδομένα μαθημάτων ή αρχεία backup σε issues, screenshots ή logs. Για αναφορά ευπάθειας χρησιμοποίησε ιδιωτικό κανάλι του repository host, όχι δημόσιο issue. Έλεγχε τις παραγωγικές εξαρτήσεις με `pnpm audit --prod` πριν από διανομή.

## Εκτέλεση σε Windows/macOS

Απαιτούνται **Node.js 22.15+** και **pnpm 10+**. Από τη ρίζα του repository:

```bash
pnpm install
pnpm mobile:start
```

Η `pnpm mobile:start` χτίζει και σερβίρει την production PWA στο `http://localhost:5173`. Κράτησε ανοιχτό το terminal όσο χρησιμοποιείς εφαρμογή, συγχρονισμό LMS ή AI. Το localhost παρέχει το secure browser context που απαιτούν το WebCrypto και το service worker. Σε Windows/macOS, το bridge χρησιμοποιεί το trust store του λειτουργικού για τις upstream HTTPS συνδέσεις.

Για ανάπτυξη με hot reload:

```bash
pnpm mobile:dev
```

Η development έκδοση δεν ενεργοποιεί το offline PWA service worker.

## Native builds

### Android APK

Χρειάζονται JDK 21, Android SDK Platform 36 και Build Tools 36, καθώς και αποδοχή των Android SDK licenses. Εκτέλεσε:

```bash
pnpm mobile:android
```

Το debug-signed APK παράγεται στο `apps/mobile/native-artifacts/DPS.guide-android-debug.apk`. Είναι για εγκατάσταση/sideload, όχι υπογεγραμμένη έκδοση Play Store.

### iOS IPA

Η κατασκευή απαιτεί macOS και Xcode 16+. Εκτέλεσε σε Mac:

```bash
pnpm mobile:ios
```

Παράγεται unsigned IPA στο `apps/mobile/native-artifacts/DPS.guide-unsigned.ipa`, για τοπική υπογραφή και sideload με εργαλείο όπως το Sideloadly. [Οι αναλυτικές οδηγίες εγκατάστασης](docs/install.md) καλύπτουν το build, το sideload, το αυτόματο refresh και τη [δοκιμή μέσα από το Xcode](docs/install.md#testing-from-xcode). Τα signing keys και τα Apple credentials πρέπει να μένουν εκτός repository.

## Ανάπτυξη και έλεγχοι

```bash
pnpm typecheck
pnpm typecheck:tests
pnpm lint
pnpm test
pnpm test:smoke
pnpm test:e2e
pnpm check:ownership --lane W0
pnpm mobile:build
pnpm audit --prod
```

Πριν από το πρώτο `pnpm test:e2e` εγκατάστησε τους browsers με `pnpm exec playwright install chromium webkit`. Τα E2E τρέχουν σε desktop Chromium και σε προφίλ iPhone με WebKit.

Έλεγχοι των native projects, μετά από `pnpm mobile:build` και `cap sync`:

```bash
# Android (από το apps/mobile/android)
./gradlew testDebugUnitTest assembleDebug :app:assembleDebugAndroidTest

# iOS, σε Mac με Xcode (από τη ρίζα)
xcodebuild test -project apps/mobile/ios/App/App.xcodeproj -scheme App \
  -destination 'platform=iOS Simulator,name=iPhone 17' CODE_SIGNING_ALLOWED=NO
```

Η πρώτη εντολή χτίζει τα Android instrumentation tests αλλά δεν τα εκτελεί· για την εκτέλεσή τους χρειάζεται συσκευή ή emulator.

Τα mocks και τα fixtures χρησιμοποιούνται μόνο από tests. Τα fixtures LMS είναι συνθετικά· η επιτυχία τους δεν υποκαθιστά ζωντανό έλεγχο σύνδεσης σε κάθε ίδρυμα. Το `mobile:build` παράγει την browser/PWA έκδοση στο `apps/mobile/dist`.

## Δομή repository

- `apps/mobile`: Ionic React, PWA και Capacitor εφαρμογές iOS/Android.
- `apps/cli`: προαιρετικό CLI χωρίς κρυπτογραφημένο vault.
- `packages/core`: domain μοντέλα, συμβόλαια και ντετερμινιστικοί υπολογισμοί.
- `packages/eclass`: connectors Open eClass και Moodle.
- `packages/extract`: εξαγωγή περιεχομένου PDF, Office και TXT.
- `packages/pipeline`: συγχρονισμός και ανάλυση μαθημάτων.
- `packages/ai`: Gemini και Ollama adapters.
- `packages/adapters-capacitor`, `packages/adapters-node`: adapters πλατφόρμας.

Οι παλιές προδιαγραφές, τα orchestration prompts και τα handoff snapshots κάτω από το `docs/` είναι ιστορικό υλικό· δες το [ευρετήριο τεκμηρίωσης](docs/README.md).

## Συνεισφορά & Κοινότητα

Οι συνεισφορές είναι ευπρόσδεκτες — από LMS connectors και βελτιώσεις OCR/AI tutor μέχρι mobile UI και τεκμηρίωση!

- Διάβασε το [CONTRIBUTING.md](CONTRIBUTING.md) για οδηγίες ανάπτυξης, ελέγχους (`pnpm test`, `pnpm typecheck`, `pnpm lint`) και κανόνες ιδιωτικότητας.
- Άνοιξε [Bug Report, Feature Request ή LMS Request](https://github.com/train-cell/DPS.guide/issues/new/choose) ή μπες στα [GitHub Discussions](https://github.com/train-cell/DPS.guide/discussions).
- Δες επίσης τον [Κώδικα Δεοντολογίας](CODE_OF_CONDUCT.md) και την [Πολιτική Ασφαλείας](SECURITY.md).

## Άδεια

Το DPS.guide διατίθεται υπό την άδεια [MIT](LICENSE). Οι τρίτες βιβλιοθήκες διατηρούν τις δικές τους άδειες και notices.
