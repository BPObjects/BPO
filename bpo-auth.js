/* bpo-auth.js — passerelle d'accès. À inclure EN HAUT du <body> de app.html :
     <script type="module" src="bpo-auth.js"></script>
   v4 — ESSAI LIBRE SANS COMPTE : sans session, une session ANONYME Supabase
   est créée (2 jours d'accès complet, côté serveur via le trigger v4) ; repli
   sur compte.html si la fonctionnalité est désactivée. L'anonyme voit un
   bandeau « créez votre compte pour conserver votre travail » ; à la création
   du compte, le MÊME utilisateur est converti (travail conservé, essai 15 j).
   Essai en cours -> bandeau N jours ; essai terminé -> mode découverte
   (data-bpo-demo + bpo-demo-gate.js). Capture aussi ?ref= (attribution).
   Bandeaux localisés (19 langues) et EN FLUX (v5 : plus de chevauchement).
   v6 — la langue suit CELLE DU SITE : ?lang= sinon localStorage bpo_lang
   (posé par le sélecteur de langue de l'app) sinon navigateur ; et le bandeau
   se re-rend à chaud sur l'évènement `bpo-lang` émis par setLang() d'app.html.    v7 — le bandeau anonyme propose AUSSI « me connecter » : un ABONNÉ arrivant
   sur un navigateur neuf recevait une session anonyme et n'avait aucune voie
   de retour vers son compte payé (correctif jumeau dans compte.html).
   v8 — l'attribution suit AUSSI l'essai anonyme : le ?ref= mémorisé part
   dans les métadonnées de la session anonyme (profiles.ref_source dès la
   première visite, plus seulement à la création du compte). Un navigateur
   PILOTÉ (navigator.webdriver : Chrome sans tête des bancs, robots) est
   marqué 'robot' pour sortir des statistiques de visiteurs.
   v9 (27/12/2026) — ESSAI EN ATTENTE : Supabase limite les sessions anonymes
   par heure et par adresse IP (429 : agence, école, salon derrière une même
   adresse). Un refus ou une panne n'envoie plus à la page de connexion :
   l'atelier s'ouvre en découverte, réessaie seul, puis lève les blocages sans
   recharger. compte.html reste le repli si l'essai anonyme est désactivé. */
/* supabase-js VENDORISÉ (2.110.7, bundle esm.sh rapatrié dans ./vendor/) :
   plus aucun code d'authentification chargé depuis un CDN externe. */
import { createClient } from "./vendor/supabase-js-2.110.7.js";
import { SUPABASE_URL, SUPABASE_ANON, PRICE_LABEL, PRICE_LABEL_SHORT, OWNER_EMAILS } from "./bpo-config.js";
const sb = createClient(SUPABASE_URL, SUPABASE_ANON);

/* Vérification d'accès CÔTÉ SERVEUR (fonction Edge check-access) — utilisée par
   les exports DQE de app.html. true si abonné ou essai en cours. */
window.BPO_CHECK_ACCESS = async () => {
  try{
    const { data:{ session } } = await sb.auth.getSession();
    if(!session) return false;
    const r = await fetch(SUPABASE_URL+"/functions/v1/check-access",
      { method:"POST", headers:{ "Authorization":"Bearer "+session.access_token } });
    const j = await r.json().catch(()=>({}));
    return j.access === true;
  }catch(e){ return false; }
};

/* i18n des bandeaux — clé = chaîne française ; __*__ = gabarits à {n}. */
const AUTH_I18N = {
  pl:{"J’ai déjà un compte — me connecter":"Mam już konto — zaloguj się","S’abonner":"Subskrybuj","Créer mon compte":"Utwórz moje konto","__TRIAL_LEFT__":"Bezpłatny okres próbny: pozostało dni: {n}.","__ANON_LEFT__":"Bezpłatna wersja próbna: pozostało dni: {n} — utwórz bezpłatne konto, aby zachować swoją pracę.","__ANON_ENDED__":"Bezpłatna wersja próbna dobiegła końca — utwórz bezpłatne konto: 15 dni pełnej wersji próbnej, Twoja praca zostanie zachowana.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Okres próbny zakończony — pracownia pozostaje otwarta w trybie poznawczym. Eksport i drukowanie są zarezerwowane dla subskrybentów."},
  sv:{"J’ai déjà un compte — me connecter":"Jag har redan ett konto — logga in","S’abonner":"Prenumerera","Créer mon compte":"Skapa mitt konto","__TRIAL_LEFT__":"Gratis provperiod: {n} dag(ar) kvar.","__ANON_LEFT__":"Gratis prova-på: {n} dag(ar) kvar — skapa ditt kostnadsfria konto för att behålla ditt arbete.","__ANON_ENDED__":"Gratis prova-på slut — skapa ditt kostnadsfria konto: 15 dagars full provperiod, ditt arbete sparas.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Provperioden är slut — verkstaden förblir öppen i utforskningsläge. Exporter och utskrift är förbehållna prenumeranter."},
  da:{"J’ai déjà un compte — me connecter":"Jeg har allerede en konto — log ind","S’abonner":"Abonnér","Créer mon compte":"Opret min konto","__TRIAL_LEFT__":"Gratis prøve: {n} dag(e) tilbage.","__ANON_LEFT__":"Gratis prøve: {n} dag(e) tilbage — opret din gratis konto for at beholde dit arbejde.","__ANON_ENDED__":"Gratis prøve slut — opret din gratis konto: 15 dages fuld prøveperiode, dit arbejde bevares.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Prøven er slut — værkstedet forbliver åbent i opdagelsestilstand. Eksport og udskrivning er forbeholdt abonnenter."},
  no:{"J’ai déjà un compte — me connecter":"Jeg har allerede en konto — logg inn","S’abonner":"Abonner","Créer mon compte":"Opprett kontoen min","__TRIAL_LEFT__":"Gratis prøveperiode: {n} dag(er) igjen.","__ANON_LEFT__":"Gratis utprøving: {n} dag(er) igjen — opprett din gratis konto for å beholde arbeidet ditt.","__ANON_ENDED__":"Gratis utprøving er over — opprett din gratis konto: full prøveperiode på 15 dager, arbeidet ditt beholdes.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Prøveperioden er over — verkstedet forblir åpent i oppdagelsesmodus. Eksport og utskrift er forbeholdt abonnenter."},
  fi:{"J’ai déjà un compte — me connecter":"Minulla on jo tili — kirjaudu sisään","S’abonner":"Tilaa","Créer mon compte":"Luo tilini","__TRIAL_LEFT__":"Ilmainen kokeilu: päiviä jäljellä: {n}.","__ANON_LEFT__":"Ilmainen kokeilu: päiviä jäljellä: {n} — luo ilmainen tilisi säilyttääksesi työsi.","__ANON_ENDED__":"Ilmainen kokeilu päättynyt — luo ilmainen tilisi: 15 päivän täysi kokeilu, työsi säilyy.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Kokeilu päättynyt — työpaja pysyy avoinna tutustumistilassa. Viennit ja tulostus on varattu tilaajille."},
  en:{"J’ai déjà un compte — me connecter":"I already have an account — sign in","S’abonner":"Subscribe","Créer mon compte":"Create my account","__TRIAL_LEFT__":"Free trial: {n} day(s) left.","__ANON_LEFT__":"Free tryout: {n} day(s) left — create your free account to keep your work.","__ANON_ENDED__":"Free tryout over — create your free account: 15-day full trial, your work is kept.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Trial ended — the workshop stays open in discovery mode. Exports and printing are for subscribers."},
  de:{"J’ai déjà un compte — me connecter":"Ich habe bereits ein Konto — anmelden","S’abonner":"Abonnieren","Créer mon compte":"Mein Konto erstellen","__TRIAL_LEFT__":"Kostenlose Testphase: noch {n} Tag(e).","__ANON_LEFT__":"Freies Ausprobieren: noch {n} Tag(e) — erstellen Sie Ihr kostenloses Konto, um Ihre Arbeit zu behalten.","__ANON_ENDED__":"Freies Ausprobieren beendet — erstellen Sie Ihr kostenloses Konto: 15 Tage Volltest, Ihre Arbeit bleibt erhalten.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Testphase beendet — die Werkstatt bleibt im Entdeckungsmodus offen. Exporte und Druck sind Abonnenten vorbehalten."},
  es:{"J’ai déjà un compte — me connecter":"Ya tengo una cuenta — iniciar sesión","S’abonner":"Suscribirse","Créer mon compte":"Crear mi cuenta","__TRIAL_LEFT__":"Prueba gratuita: quedan {n} día(s).","__ANON_LEFT__":"Prueba libre: {n} día(s) — cree su cuenta gratuita para conservar su trabajo.","__ANON_ENDED__":"Prueba libre terminada — cree su cuenta gratuita: 15 días de prueba completa, su trabajo se conserva.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Prueba finalizada — el taller sigue abierto en modo descubrimiento. Exportaciones e impresión reservadas a los suscriptores."},
  it:{"J’ai déjà un compte — me connecter":"Ho già un account — accedi","S’abonner":"Abbonati","Créer mon compte":"Crea il mio account","__TRIAL_LEFT__":"Prova gratuita: restano {n} giorni.","__ANON_LEFT__":"Prova libera: {n} giorni — crea il tuo account gratuito per conservare il lavoro.","__ANON_ENDED__":"Prova libera terminata — crea il tuo account gratuito: 15 giorni di prova completa, il lavoro è conservato.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Prova terminata — l’atelier resta aperto in modalità scoperta. Esportazioni e stampa riservate agli abbonati."},
  pt:{"J’ai déjà un compte — me connecter":"Já tenho uma conta — iniciar sessão","S’abonner":"Subscrever","Créer mon compte":"Criar a minha conta","__TRIAL_LEFT__":"Teste gratuito: restam {n} dia(s).","__ANON_LEFT__":"Teste livre: {n} dia(s) — crie a sua conta gratuita para conservar o trabalho.","__ANON_ENDED__":"Teste livre terminado — crie a sua conta gratuita: 15 dias de teste completo, o trabalho é conservado.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Teste terminado — o atelier continua aberto em modo descoberta. Exportações e impressão reservadas aos subscritores."},
  hu:{"J’ai déjà un compte — me connecter":"Már van fiókom — bejelentkezés","S’abonner":"Előfizetés","Créer mon compte":"Fiókom létrehozása","__TRIAL_LEFT__":"Ingyenes próba: {n} nap van hátra.","__ANON_LEFT__":"Szabad próba: {n} nap — hozzon létre ingyenes fiókot a munkája megőrzéséhez.","__ANON_ENDED__":"A szabad próba lejárt — hozzon létre ingyenes fiókot: 15 napos teljes próba, a munkája megmarad.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"A próba lejárt — a műhely felfedező módban nyitva marad. Az exportok és a nyomtatás az előfizetőké."},
  ru:{"J’ai déjà un compte — me connecter":"У меня уже есть аккаунт — войти","S’abonner":"Подписаться","Créer mon compte":"Создать мой аккаунт","__TRIAL_LEFT__":"Бесплатный период: осталось дней — {n}.","__ANON_LEFT__":"Свободная проба: осталось {n} дн. — создайте бесплатный аккаунт, чтобы сохранить работу.","__ANON_ENDED__":"Свободная проба завершена — создайте бесплатный аккаунт: 15 дней полного доступа, работа сохранится.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Пробный период завершён — мастерская открыта в режиме знакомства. Экспорт и печать доступны подписчикам."},
  uk:{"J’ai déjà un compte — me connecter":"У мене вже є акаунт — увійти","S’abonner":"Підписатися","Créer mon compte":"Створити мій акаунт","__TRIAL_LEFT__":"Безкоштовний період: залишилося днів — {n}.","__ANON_LEFT__":"Вільна проба: залишилося {n} дн. — створіть безкоштовний акаунт, щоб зберегти роботу.","__ANON_ENDED__":"Вільну пробу завершено — створіть безкоштовний акаунт: 15 днів повного доступу, робота збережеться.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Пробний період завершено — майстерня відкрита в режимі знайомства. Експорт і друк доступні підписникам."},
  zh:{"J’ai déjà un compte — me connecter":"我已有账户 — 登录","S’abonner":"订阅","Créer mon compte":"创建我的账户","__TRIAL_LEFT__":"免费试用：剩余 {n} 天。","__ANON_LEFT__":"自由试用：剩余 {n} 天——创建免费账户以保留您的工作。","__ANON_ENDED__":"自由试用已结束——创建免费账户：15 天完整试用，您的工作将被保留。","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"试用已结束——工作坊在探索模式下保持开放。导出与打印为订阅用户专享。"},
  ja:{"J’ai déjà un compte — me connecter":"すでにアカウントをお持ちの方 — ログイン","S’abonner":"購読する","Créer mon compte":"アカウントを作成する","__TRIAL_LEFT__":"無料トライアル：残り {n} 日。","__ANON_LEFT__":"フリートライアル：残り {n} 日 — 無料アカウントを作成して作業を保存しましょう。","__ANON_ENDED__":"フリートライアル終了 — 無料アカウントを作成：15日間のフルトライアル、作業は保持されます。","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"トライアル終了。アトリエはディスカバリーモードで利用できます。エクスポートと印刷は購読者向けです。"},
  hi:{"J’ai déjà un compte — me connecter":"मेरा खाता पहले से है — साइन इन करें","S’abonner":"सदस्यता लें","Créer mon compte":"मेरा खाता बनाएँ","__TRIAL_LEFT__":"निःशुल्क परीक्षण: {n} दिन शेष।","__ANON_LEFT__":"मुक्त परीक्षण: {n} दिन शेष — अपना काम सहेजने हेतु निःशुल्क खाता बनाएँ।","__ANON_ENDED__":"मुक्त परीक्षण समाप्त — निःशुल्क खाता बनाएँ: 15 दिनों का पूर्ण परीक्षण, आपका काम सुरक्षित।","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"परीक्षण समाप्त — कार्यशाला खोज मोड में खुली है। निर्यात और प्रिंटिंग सदस्यों के लिए।"},
  ar:{"J’ai déjà un compte — me connecter":"لديّ حساب بالفعل — تسجيل الدخول","S’abonner":"اشترك","Créer mon compte":"إنشاء حسابي","__TRIAL_LEFT__":"تجربة مجانية: بقي {n} يومًا.","__ANON_LEFT__":"تجربة حرة: بقي {n} يومًا — أنشئ حسابًا مجانيًا للاحتفاظ بعملك.","__ANON_ENDED__":"انتهت التجربة الحرة — أنشئ حسابًا مجانيًا: 15 يومًا من التجربة الكاملة، وعملك محفوظ.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"انتهت التجربة — تبقى الورشة مفتوحة في وضع الاستكشاف. التصدير والطباعة للمشتركين."},
  ro:{"J’ai déjà un compte — me connecter":"Am deja un cont — autentificare","S’abonner":"Abonare","Créer mon compte":"Creare cont","__TRIAL_LEFT__":"Probă gratuită: încă {n} zi(le).","__ANON_LEFT__":"Testare gratuită: încă {n} zi(le) — creați-vă contul gratuit pentru a vă păstra lucrările.","__ANON_ENDED__":"Testare gratuită încheiată — creați-vă contul gratuit: probă completă de 15 zile, lucrările vă sunt păstrate.","Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés.":"Probă încheiată — atelierul rămâne deschis în modul descoperire. Exporturile și tipărirea sunt rezervate abonaților."}
};
/* v9 : essai en attente — [titre, explication] par langue */
const ATTENTE_I18N = {
  pl:["Bezpłatna wersja próbna jeszcze się nie uruchomiła.", "Możesz już swobodnie konfigurować. Ponawiamy próbę automatycznie: eksport, rendering fotorealistyczny i drukowanie odblokują się po jej uruchomieniu."],
  sv:["Din gratis provperiod har inte kunnat starta ännu.", "Konfigurera fritt under tiden. Vi försöker igen automatiskt: export, fotorendering och utskrift öppnas så snart den startar."],
  da:["Din gratis prøveperiode er ikke startet endnu.", "Konfigurér frit imens. Vi prøver igen automatisk: eksport, fotorendering og udskrivning åbnes, så snart den starter."],
  no:["Den gratis prøveperioden har ikke startet ennå.", "Konfigurer fritt i mellomtiden. Vi prøver igjen automatisk: eksport, fotorendering og utskrift åpnes så snart den starter."],
  fi:["Ilmainen kokeilu ei ole vielä käynnistynyt.", "Voit sillä välin konfiguroida vapaasti. Yritämme automaattisesti uudelleen: viennit, valokuvarenderöinti ja tulostus avautuvat heti, kun kokeilu käynnistyy."],
  en:["Your free tryout could not start yet.", "Configure freely in the meantime. We keep retrying automatically: exports, photo rendering and printing unlock as soon as it starts."],
  de:["Ihre kostenlose Testphase konnte noch nicht starten.", "Konfigurieren Sie inzwischen frei. Wir versuchen es automatisch erneut: Exporte, Foto-Rendering und Druck werden freigeschaltet, sobald sie startet."],
  es:["Su prueba gratuita aún no ha podido empezar.", "Mientras tanto, configure libremente. Lo reintentamos automáticamente: las exportaciones, el render fotográfico y la impresión se abrirán en cuanto empiece."],
  it:["La tua prova gratuita non è ancora potuta iniziare.", "Nel frattempo configura liberamente. Riproviamo automaticamente: esportazioni, render fotografico e stampa si sbloccheranno appena inizia."],
  pt:["O seu teste gratuito ainda não pôde começar.", "Entretanto, configure livremente. Tentamos de novo automaticamente: exportações, render fotográfico e impressão ficam disponíveis assim que começar."],
  hu:["Az ingyenes próba még nem tudott elindulni.", "Addig is konfiguráljon szabadon. Automatikusan újrapróbáljuk: az exportok, a fotórenderelés és a nyomtatás megnyílnak, amint a próba elindul."],
  ru:["Бесплатный пробный доступ пока не удалось запустить.", "Пока настраивайте свободно. Мы повторяем попытку автоматически: экспорт, фоторендер и печать откроются, как только доступ начнётся."],
  uk:["Безкоштовний пробний доступ поки не вдалося запустити.", "Тим часом налаштовуйте вільно. Ми повторюємо спробу автоматично: експорт, фоторендер і друк відкриються, щойно доступ почнеться."],
  zh:["您的免费试用暂时未能开始。", "在此期间可自由配置。我们会自动重试：试用开始后，导出、照片级渲染和打印即可使用。"],
  ja:["無料トライアルをまだ開始できていません。", "その間も自由に設定できます。自動的に再試行します。開始すると、エクスポート、フォトレンダリング、印刷が使えるようになります。"],
  hi:["आपका निःशुल्क परीक्षण अभी शुरू नहीं हो सका।", "तब तक स्वतंत्र रूप से कॉन्फ़िगर करें। हम अपने आप फिर कोशिश कर रहे हैं: शुरू होते ही निर्यात, फोटो रेंडर और प्रिंटिंग खुल जाएँगे।"],
  ar:["لم تتمكن تجربتك المجانية من البدء بعد.", "يمكنك الضبط بحرّية في هذه الأثناء. نعيد المحاولة تلقائيًا: سيُتاح التصدير والعرض الواقعي والطباعة فور بدئها."],
  ro:["Perioada de probă gratuită nu a putut începe încă.", "Între timp, configurați liber. Reîncercăm automat: exporturile, randarea foto și tipărirea se deblochează imediat ce începe."]
};
const ATTENTE_FR = ["Votre essai libre n’a pas encore pu démarrer.", "Configurez librement en attendant. Nous réessayons automatiquement : exports, rendu photo et impression s’ouvriront dès qu’il démarre."];
for(const l in ATTENTE_I18N) if(AUTH_I18N[l]) AUTH_I18N[l].__ATTENTE__ = ATTENTE_I18N[l];
const attente = i => ((ALANG && ALANG.__ATTENTE__) || ATTENTE_FR)[i];
/* v6 : la langue du bandeau = celle du SITE. Ordre : ?lang= (test/forçage)
   -> localStorage bpo_lang (posé par le sélecteur de langue d'app.html)
   -> navigateur. Les 18 langues du site y sont (pl/sv/da/fi/no : 07/12/2026) ;
   repli anglais pour toute autre. */
function pickLang(){
  try{
    const p = /[?&]lang=([a-z]{2})/.exec(location.search);
    let n = (p && p[1]) || "";
    if(!n){ try{ n = localStorage.getItem("bpo_lang") || ""; }catch(e){} }
    if(!n) n = navigator.language || "fr";
    n = n.toLowerCase().slice(0,2).replace(/^n[bn]$/,"no");
    return n==="fr" ? null : (AUTH_I18N[n] || AUTH_I18N.en);
  }catch(e){ return null; }
}
let ALANG = pickLang();
const AT = s => (ALANG && ALANG[s]) || s;

/* Attribution d'origine : ?ref=<canal> capté dès l'app (même clé que compte.html) */
try{
  const m = /[?&]ref=([A-Za-z0-9_\-]{1,32})/.exec(location.search);
  if(m) localStorage.setItem("bpoRef", m[1].toLowerCase());
}catch(e){}

function banner(mkTxt, mkCta, connexion){
  /* v5 : bandeau DANS LE FLUX (premier enfant du body) — il pousse tout le
     document naturellement, aucun chevauchement possible ; la hauteur de #app
     est recalee (et suivie par ResizeObserver : zoom, retour a la ligne...).
     v6 : mkTxt/mkCta sont des FABRIQUES de texte — le bandeau se re-rend au
     changement de langue du site (évènement `bpo-lang` émis par setLang). */
  const b=document.createElement("div");
  b.style.cssText="position:relative;z-index:100000;background:#ff8a3d;color:#1a1d23;font:600 12px system-ui;text-align:center;padding:6px;line-height:1.3;";
  const rendre = () => {
    const cta = (mkCta && mkCta()) || (AT("S’abonner")+' ('+PRICE_LABEL_SHORT+')');
    let h = mkTxt()+' &nbsp;<a href="compte.html" style="color:#1a1d23;text-decoration:underline;display:inline-block;padding:6px 2px;margin:-6px 0;">'+cta+'</a>';
    /* v7 : seconde issue pour un abonné dont la session est repassée anonyme. */
    if(connexion) h += ' &nbsp;·&nbsp; <a href="compte.html" style="color:#1a1d23;text-decoration:underline;display:inline-block;padding:6px 2px;margin:-6px 0;">'+AT("J’ai déjà un compte — me connecter")+'</a>';
    b.innerHTML = h;
  };
  rendre();
  document.body.insertBefore(b, document.body.firstChild);
  const cale = () => {
    if(!b.isConnected) return;
    const h=b.offsetHeight||28, app=document.getElementById("app");
    if(app){ app.style.height="calc(100dvh - "+h+"px)"; }
  };
  cale();
  if(window.ResizeObserver){ new ResizeObserver(cale).observe(b); }
  window.addEventListener("resize", cale);
  document.addEventListener("bpo-lang", () => { ALANG = pickLang(); rendre(); cale(); });
  return () => { b.remove(); const app=document.getElementById("app"); if(app) app.style.height=""; };
}

/* Compte propriétaire : débloque les marques `prive:'compte'` (catalogue intégré,
   accord fabricant en attente). L'attribut est posé APRÈS coup — app.html écoute
   l'évènement pour reconstruire sa liste de marques. */
function marquerProprietaire(session){
  try{
    const mail = (session?.user?.email || "").trim().toLowerCase();
    if(!mail || !(OWNER_EMAILS||[]).some(m => String(m).trim().toLowerCase() === mail)) return;
    document.documentElement.setAttribute("data-bpo-owner", "1");
    window.dispatchEvent(new Event("bpo-owner"));
  }catch(e){}
}

/* Journal des connexions (journal.html, réservé au propriétaire) : une ligne par
   visite, sans adresse IP. Muet en cas d'échec : l'atelier n'en dépend pas. */
async function noterVisite(){
  try{
    if(navigator.webdriver) return;
    const u = navigator.userAgent || "";
    const ap = /SketchUp/i.test(u) ? "SketchUp" : /iPhone|iPod/.test(u) ? "iPhone"
      : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad"
      : /Android/.test(u) ? (/Mobile/.test(u) ? "Téléphone Android" : "Tablette Android")
      : /Windows/.test(u) ? "Windows" : /Macintosh/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "Autre";
    let l = ""; try{ l = localStorage.getItem("bpo_lang") || ""; }catch(e){}
    await sb.rpc("noter_visite", { p_appareil: ap, p_langue: (l || navigator.language || "").slice(0,2).toLowerCase() });
  }catch(e){}
}

/* v9 : demande la session d'essai. { session } ou { desactive } ou {} (refus passager, panne). */
async function demandeEssai(){
  try{
    /* v8 : origine de la visite (même clé que compte.html), ou 'robot'. */
    let ref = "";
    try{ ref = localStorage.getItem("bpoRef") || ""; }catch(e){}
    if(!/^[a-z0-9_\-]{1,32}$/.test(ref)) ref = "";
    if(navigator.webdriver) ref = "robot";
    const { data, error } = await sb.auth.signInAnonymously(ref ? { options:{ data:{ ref } } } : undefined);
    if(data?.session) return { session: data.session };
    return { desactive: /anonymous_provider_disabled|signup_disabled|(sign-ins|signups).*(disabled|not allowed)/i.test((error?.code || "")+" "+(error?.message || "")) };
  }catch(e){ return {}; }
}
/* v9 : découverte provisoire, jusqu'à obtenir une session. Une place se libère
   toutes les 2 min environ côté Supabase : on réessaie à 1, 3, 6 min puis toutes
   les 10 min, et dès que le réseau revient. */
function attendEssai(){
  const h = document.documentElement;
  h.setAttribute("data-bpo-demo","1");
  window.BPO_DEMO_ATTENTE = { titre: () => attente(0), texte: () => attente(1), cta: () => AT("Créer mon compte") };
  window.dispatchEvent(new Event("bpo-demo"));
  const retire = banner(() => attente(0)+" "+attente(1), () => AT("Créer mon compte"), true);
  return new Promise(fini => {
    const pas = [60, 120, 180]; let mt = 0, enCours = false, clos = false;
    const essaie = async () => {
      if(enCours || clos) return; enCours = true; clearTimeout(mt);
      /* session prise entre-temps dans un autre onglet ? */
      let s = null; try{ s = (await sb.auth.getSession()).data.session; }catch(e){}
      if(!s) s = (await demandeEssai()).session;
      enCours = false;
      if(!s){ mt = setTimeout(essaie, (pas.shift() || 600)*1000); return; }
      clos = true; window.removeEventListener("online", essaie);
      retire(); delete window.BPO_DEMO_ATTENTE; h.removeAttribute("data-bpo-demo");
      window.dispatchEvent(new Event("bpo-demo")); fini(s);
    };
    window.addEventListener("online", essaie);
    mt = setTimeout(essaie, pas.shift()*1000);
  });
}

(async () => {
  /* Voie compat moteurs anciens (bpo-es5.js) : quand elle possède la page
     (vraie fenêtre SketchUp 2021, ou banc forcé ?es5=1), on s'efface —
     sur moteur ancien ce module ne se charge de toute façon jamais. */
  if (window.BPO_OLD_ENGINE) return;
  if (window.BPO_BRIQUE) return;   /* brique fabricant (bpo-brique.js) : ni compte, ni essai, ni bandeau */
  let { data:{ session } } = await sb.auth.getSession();
  if(!session){
    /* ESSAI LIBRE : session anonyme (2 jours côté serveur). Désactivé : compte.html. */
    const r = await demandeEssai();
    if(r.desactive){ location.replace("compte.html"); return; }
    session = r.session || await attendEssai();
  }
  marquerProprietaire(session);
  noterVisite();
  /* L'ATELIER SUIT LE COMPTE (2026-08-06) : projets/préférences synchronisés
     par bpo-sync.js (fenêtre SketchUp comprise). Import dynamique : si le
     module manque ou casse, l'accès fonctionne exactement comme avant. */
  import("./bpo-sync.js").then(m => m.startSync(sb))
    .catch(e => { try{ console.warn("BPO sync : module indisponible ("+(e&&e.message)+")"); }catch(_){} });
  const anon = !!session.user?.is_anonymous;
  const { data: prof } = await sb.from("profiles").select("plan,trial_ends_at").eq("id", session.user.id).single();
  const active = prof?.plan === "active";
  /* revue UI 26/12/2026 : 10 min de tolérance d'horloge — un essai de 2 jours tout neuf s'affichait « 3 j » */
  const leftMs = prof ? (new Date(prof.trial_ends_at)-Date.now()) : 0;
  const left = leftMs > 0 ? Math.max(1, Math.ceil((leftMs-600000)/86400000)) : 0;
  if(active) return;                         /* abonné : accès complet */
  if(left > 0){
    if(anon){
      banner(() => (ALANG ? AT("__ANON_LEFT__") : "Essai libre : {n} j — créez votre compte gratuit pour conserver votre travail.").replace("{n}", left),
             () => AT("Créer mon compte"), true);
    } else {
      banner(() => ALANG ? AT("__TRIAL_LEFT__").replace("{n}", left)
                         : "Essai gratuit : "+left+" jour"+(left>1?"s":"")+" restant"+(left>1?"s":"")+".");
    }
    return;
  }
  /* essai terminé (anonyme ou compte) -> FIN D'ESSAI DOUCE : l'atelier reste
     ouvert, bpo-demo-gate.js intercepte exports / impression / chiffrage / rendu photo. */
  window.BPO_PRICE_LABEL = PRICE_LABEL;
  document.documentElement.setAttribute("data-bpo-demo","1");
  window.dispatchEvent(new Event("bpo-demo"));
  if(anon){
    banner(() => ALANG ? AT("__ANON_ENDED__")
                       : "Essai libre terminé — créez votre compte gratuit : 15 jours d'essai complet, votre travail est conservé.",
           () => AT("Créer mon compte"), true);
  } else {
    banner(() => AT("Essai terminé — l’atelier reste ouvert en découverte. Exports et impression réservés aux abonnés."));
  }
})();
