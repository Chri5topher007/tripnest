TRIPNEST — ആദ്യ Project Files

ഈ പതിപ്പിൽ:
- English + Malayalam Home Page
- Search/filter demo cards
- Installable PWA manifest + service worker
- Supabase-നുള്ള പ്രാരംഭ database schema (database/schema.sql)

പ്രധാന കുറിപ്പ്:
ഇപ്പോൾ കാണുന്ന യാത്ര/പരിപാടി കാർഡുകൾ DEMO മാത്രമാണ്. യഥാർത്ഥ user accounts,
organizer publishing, payments, QR ticket validation എന്നിവ ഇനിയും ബന്ധിപ്പിച്ചിട്ടില്ല.

പരീക്ഷിക്കാൻ:
1. ZIP extract ചെയ്യുക.
2. ഫോൾഡർ ഒരു static hosting service-ലേക്ക് upload ചെയ്യുക (Cloudflare Pages പോലുള്ളത്).
3. HTTPS URL തുറക്കുക.
4. Android Chrome: menu > Install app / Add to Home screen.
   iPhone Safari: Share > Add to Home Screen > Open as Web App.

Service worker/PWA install ശരിയായി പ്രവർത്തിക്കാൻ localhost അല്ലെങ്കിൽ HTTPS വേണം.
കമ്പ്യൂട്ടറിൽ local preview ചെയ്യാൻ Python ഇൻസ്റ്റാൾ ചെയ്തിട്ടുണ്ടെങ്കിൽ:
  python -m http.server 8000
എന്നിട്ട് http://localhost:8000 തുറക്കുക.

അടുത്ത ഘട്ടം:
Supabase project സൃഷ്ടിച്ച് database/schema.sql സുരക്ഷിതമായി run ചെയ്യുക.
RLS policies, admin role security, payment server functions എന്നിവ ചേർക്കുന്നതിന്
മുമ്പ് public data access തുറക്കരുത്. Secret keys ഒരിക്കലും browser code-ൽ ഇടരുത്.
