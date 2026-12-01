import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'cz' | 'de';

const cz = {
  appName: 'GHZ Bau', email: 'E-mail', password: 'Heslo', login: 'Přihlásit', loginError: 'Přihlášení se nepovedlo. Zkontroluj e-mail a heslo.',
  logout: 'Odhlásit', loading: 'Načítám …', save: 'Uložit', cancel: 'Zrušit', delete: 'Smazat', edit: 'Upravit', back: 'Zpět', all: 'Vše', error: 'Něco se nepovedlo',
  vent: 'Vzduchotechnika', heat: 'Topení', san: 'Sanita',
  // dělník
  tabHome: 'Domů', tabSites: 'Stavby', tabTime: 'Docházka', tabDiary: 'Deník', tabNews: 'Zprávy',
  hello: 'Dobrý den', todayNot: 'Dnešní docházka ještě není zapsaná', todayYes: 'Dnes zapsáno', enterTime: 'Zapsat docházku', showTime: 'Zobrazit docházku',
  mySites: 'Stavby', newsTitle: 'Zprávy od vedení', important: 'Důležité', noData: 'Zatím tu nic není.',
  plans: 'Plány (PDF)', diary: 'Deník', leader: 'Stavbyvedoucí', navigate: 'Trasa', open: 'Otevřít', newEntry: 'Nový zápis',
  week: 'Týden', weekSum: 'Součet za týden', notFilled: 'nezapsáno', fill: 'Doplnit', fixToday: 'Opravit dnes', fixed: 'opraveno',
  enterDay: 'Zapsat docházku', fixTitle: 'Oprava', fixWarn: 'Jen dnes a jen 1×. Potom den může změnit jen vedení. Původní čas zůstane vedení vidět.',
  date: 'Datum', site: 'Stavba', from: 'Příchod', to: 'Odchod', pause: 'Pauza', hours: 'Hodin', timeSaved: 'Docházka uložena', fixSaved: 'Oprava uložena',
  already: 'Tento den už je zapsaný – použij „Opravit dnes“.', pastLocked: 'Minulé dny může změnit jen vedení.', noMoreFix: 'Oprava už byla využita – obrať se na vedení.', badTime: 'Zadej čas ve tvaru 07:00.', pickSite: 'Vyber stavbu.',
  weekNote: 'Týdenní výpis si stahuje vedení.',
  diaryHint: 'Nic není povinné – napiš to, jak ti vyhovuje. Nejdůležitější jsou fotky.', photos: 'Fotky', camera: 'Vyfotit', gallery: 'Z galerie',
  note: 'Co se dělalo? (nepovinné)', problems: 'Problémy (nepovinné)', problem: 'Problém', saveEntry: 'Uložit zápis', entrySaved: 'Zápis uložen', uploading: 'Nahrávám fotky …',
  // vedení
  mgmt: 'Vedení', tabDash: 'Přehled', tabWeb: 'Web', tabPeople: 'Docházka', tabMsgs: 'Zprávy',
  sToday: 'dnes zapsáno', sSites: 'aktivní stavby', sProblems: 'problémy (7 dní)', sWeb: 'projektů na webu', latestDiary: 'Nejnovější zápisy v deníku',
  projects: 'Projekty', posts: 'Aktuality', addProject: 'Přidat projekt', addPost: 'Přidat aktualitu', published: 'Na webu', draft: 'Koncept',
  title: 'Nadpis', text: 'Text', place: 'Místo', trades: 'Obory', client: 'Investor', period: 'Období', category: 'Kategorie', publish: 'Zveřejnit na webu',
  catProject: 'Projekty', catJobs: 'Práce', catCompany: 'Firma', cover: 'Hlavní', addPhoto: 'Přidat fotku', confirmDelete: 'Opravdu smazat? Nejde to vrátit.',
  saved: 'Uloženo', deleted: 'Smazáno', newSite: 'Nová stavba', siteName: 'Název stavby', address: 'Adresa', activeSite: 'Aktivní stavba', uploadPdf: 'Nahrát PDF',
  teamSum: 'Součet za celý tým', exportAll: 'Stáhnout týdenní výpis (Excel)', exportOne: 'Výpis pracovníka', exportNote: 'Excel obsahuje celkový přehled a list pro každého pracovníka zvlášť.',
  people: 'Lidé', role: 'Role', admin: 'Vedení', worker: 'Dělník', newMsg: 'Nová zpráva', markImportant: 'Označit jako důležité', send: 'Poslat všem', sent: 'Odesláno',
  correctedBy: 'Oprava pracovníkem', hoursShort: 'h', closed: 'uzavřený', running: 'probíhá', accountsHint: 'Nové účty se zakládají v Supabase (Authentication → Add user). Tady jim nastavíš jméno a roli.',
  inquiries: 'Poptávky z webu', inqContact: 'Kontakt', inqProject: 'Poptávka projektu', inqJob: 'Zájem o práci', inqOpen: 'Nové', inqDone: 'Vyřízené', inqEmpty: 'Žádné poptávky', inqMarkDone: 'Označit jako vyřízené', inqReopen: 'Vrátit mezi nové', name: 'Jméno', langOfText: 'Jazyk textu', accounts: 'Správa účtů', newAccount: 'Nový účet', createAccount: 'Založit účet', generate: 'Vygenerovat', inactive: 'neaktivní', accountCreated: 'Účet je založený', passHint: 'Heslo si poznač nebo ho rovnou pošli – později ho uvidíš jen jako nové heslo.', sendLogin: 'Poslat přihlašovací údaje', adminWarn: 'Účet vedení uvidí docházku všech, může měnit web a zakládat další účty.', newPassword: 'Nové heslo', setPassword: 'Nastavit heslo a poslat', dows: ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'],
};
const de: typeof cz = {
  appName: 'GHZ Bau', email: 'E-Mail', password: 'Passwort', login: 'Anmelden', loginError: 'Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.',
  logout: 'Abmelden', loading: 'Lädt …', save: 'Speichern', cancel: 'Abbrechen', delete: 'Löschen', edit: 'Bearbeiten', back: 'Zurück', all: 'Alle', error: 'Etwas ist schiefgelaufen',
  vent: 'Lüftung', heat: 'Heizung', san: 'Sanitär',
  tabHome: 'Start', tabSites: 'Baustellen', tabTime: 'Zeiten', tabDiary: 'Tagebuch', tabNews: 'Infos',
  hello: 'Guten Tag', todayNot: 'Arbeitszeit heute noch nicht eingetragen', todayYes: 'Heute eingetragen', enterTime: 'Arbeitszeit eintragen', showTime: 'Zeiten ansehen',
  mySites: 'Baustellen', newsTitle: 'Mitteilungen der Leitung', important: 'Wichtig', noData: 'Noch keine Einträge.',
  plans: 'Pläne (PDF)', diary: 'Bautagebuch', leader: 'Bauleitung', navigate: 'Route', open: 'Öffnen', newEntry: 'Neuer Eintrag',
  week: 'KW', weekSum: 'Summe der Woche', notFilled: 'nicht eingetragen', fill: 'Eintragen', fixToday: 'Heute korrigieren', fixed: 'korrigiert',
  enterDay: 'Arbeitszeit eintragen', fixTitle: 'Korrektur', fixWarn: 'Nur heute und nur 1×. Danach ändert den Tag nur die Geschäftsleitung. Die ursprüngliche Zeit bleibt sichtbar.',
  date: 'Datum', site: 'Baustelle', from: 'Beginn', to: 'Ende', pause: 'Pause', hours: 'Stunden', timeSaved: 'Arbeitszeit gespeichert', fixSaved: 'Korrektur gespeichert',
  already: 'Dieser Tag ist schon eingetragen – nutze „Heute korrigieren“.', pastLocked: 'Vergangene Tage ändert nur die Geschäftsleitung.', noMoreFix: 'Korrektur schon genutzt – bitte Leitung kontaktieren.', badTime: 'Zeit bitte als 07:00 eingeben.', pickSite: 'Bitte Baustelle wählen.',
  weekNote: 'Den Wochenauszug lädt die Geschäftsleitung herunter.',
  diaryHint: 'Kein Feld ist Pflicht – schreib es so, wie es passt. Am wichtigsten sind die Fotos.', photos: 'Fotos', camera: 'Foto aufnehmen', gallery: 'Aus Galerie',
  note: 'Was wurde gemacht? (optional)', problems: 'Probleme (optional)', problem: 'Problem', saveEntry: 'Eintrag speichern', entrySaved: 'Eintrag gespeichert', uploading: 'Fotos werden hochgeladen …',
  mgmt: 'Geschäftsleitung', tabDash: 'Übersicht', tabWeb: 'Website', tabPeople: 'Zeiten', tabMsgs: 'Infos',
  sToday: 'heute eingetragen', sSites: 'aktive Baustellen', sProblems: 'Probleme (7 Tage)', sWeb: 'Projekte online', latestDiary: 'Neueste Bautagebuch-Einträge',
  projects: 'Projekte', posts: 'Aktuelles', addProject: 'Projekt hinzufügen', addPost: 'Beitrag hinzufügen', published: 'Online', draft: 'Entwurf',
  title: 'Titel', text: 'Text', place: 'Ort', trades: 'Gewerke', client: 'Bauherr', period: 'Zeitraum', category: 'Kategorie', publish: 'Auf der Website veröffentlichen',
  catProject: 'Projekte', catJobs: 'Jobs', catCompany: 'Unternehmen', cover: 'Titelbild', addPhoto: 'Foto hinzufügen', confirmDelete: 'Wirklich löschen? Nicht rückgängig zu machen.',
  saved: 'Gespeichert', deleted: 'Gelöscht', newSite: 'Neue Baustelle', siteName: 'Name der Baustelle', address: 'Adresse', activeSite: 'Aktive Baustelle', uploadPdf: 'PDF hochladen',
  teamSum: 'Summe Team', exportAll: 'Wochenauszug herunterladen (Excel)', exportOne: 'Auszug Mitarbeiter', exportNote: 'Die Excel-Datei enthält eine Gesamtübersicht und ein Blatt pro Mitarbeiter.',
  people: 'Mitarbeiter', role: 'Rolle', admin: 'Leitung', worker: 'Mitarbeiter', newMsg: 'Neue Mitteilung', markImportant: 'Als wichtig markieren', send: 'An alle senden', sent: 'Gesendet',
  correctedBy: 'Korrektur durch Mitarbeiter', hoursShort: 'h', closed: 'abgeschlossen', running: 'läuft', accountsHint: 'Neue Konten werden in Supabase angelegt (Authentication → Add user). Hier setzt du Name und Rolle.',
  inquiries: 'Web-Anfragen', inqContact: 'Kontakt', inqProject: 'Projektanfrage', inqJob: 'Bewerbung', inqOpen: 'Neu', inqDone: 'Erledigt', inqEmpty: 'Keine Anfragen', inqMarkDone: 'Als erledigt markieren', inqReopen: 'Wieder öffnen', name: 'Name', langOfText: 'Sprache des Textes', accounts: 'Konten verwalten', newAccount: 'Neues Konto', createAccount: 'Konto anlegen', generate: 'Erzeugen', inactive: 'inaktiv', accountCreated: 'Konto angelegt', passHint: 'Passwort notieren oder gleich senden – später nur als neues Passwort sichtbar.', sendLogin: 'Zugangsdaten senden', adminWarn: 'Ein Leitungskonto sieht alle Zeiten, kann die Website ändern und weitere Konten anlegen.', newPassword: 'Neues Passwort', setPassword: 'Passwort setzen und senden', dows: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
};
export const STRINGS = { cz, de };
export type Strings = typeof cz;

type Ctx = { lang: Lang; t: Strings; setLang: (l: Lang) => void };
const LangContext = createContext<Ctx>({ lang: 'cz', t: cz, setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('cz');
  useEffect(() => {
    AsyncStorage.getItem('ghz-lang').then((v) => { if (v === 'de' || v === 'cz') setLangState(v); }).catch(() => {});
  }, []);
  const setLang = (l: Lang) => { setLangState(l); AsyncStorage.setItem('ghz-lang', l).catch(() => {}); };
  return <LangContext.Provider value={{ lang, t: STRINGS[lang], setLang }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);
