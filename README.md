# ⌚ Montres homme – La Réunion (< 250 €)

Chaque matin vers **10h (heure de La Réunion)**, GitHub cherche (puis toutes les 2 h dans la journée, sans notification) les **montres pour homme**
à moins de 250 € sur **ParuVendu** (.re et .fr) et dans les magasins **Cash Express** de Saint-Pierre et Sainte-Clotilde. Il écarte les montres connectées, les montres de
sport, les montres pour femme ou enfant et les accessoires, puis :

- met à jour l'appli (onglets « Sélection 974 » et « Omega » : toutes les Omega homme en vente à La Réunion et en métropole, sur ParuVendu, Cash Express et Collector Square) : https://camiliangrignon8002-sudo.github.io/montres-reunion/
- envoie une **notification sur le téléphone** (appli ntfy, sujet `montres974-ut9qstgpdc`) :
  un résumé, puis une notification par nouvelle montre avec sa photo et deux boutons,
  **Contacter le vendeur** et **Google Maps**.

## Installer sur le téléphone

1. **Notifications** : installe l'appli gratuite **ntfy**, appuie sur **+** et abonne-toi
   au sujet `montres974-ut9qstgpdc`.
2. **Appli** : ouvre le lien ci-dessus dans **Safari**, appuie sur **Partager** (le carré avec
   une flèche), puis **Sur l'écran d'accueil**. Sur Android, ouvre-le dans Chrome, menu ⋮,
   puis **Ajouter à l'écran d'accueil**.

## Réglages

- Prix maximum : `PRIX_MAX` dans `montres.py`.
- Heure : ligne `cron` dans `.github/workflows/montres.yml` (`0 6 * * *` = 10h Réunion).
- Mots exclus et marques reconnues : listes `EXCLURE`, `FEMME` et `MONTRE` dans `montres.py`.
- Lancer une recherche tout de suite : onglet **Actions → Montres Réunion → Run workflow**.

## Limites

- Annonces publiées ou mises à jour depuis 2024 (réglable avec `DEPUIS` dans `montres.py`).
- Leboncoin, Facebook Marketplace et Vinted bloquent la lecture automatique : ils ne sont pas inclus.
- La carte montre la commune du vendeur, pas son adresse exacte.

---

# 🏠 Logements Nord Réunion (studio à T3, jusqu'à 740 €)

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/logements/

**Toutes les heures, jour et nuit**, GitHub cherche les **appartements à louer**
(studio, T1, T2, T3) à **740 € maximum** à Saint-Denis (avec Sainte-Clotilde et La Montagne), Sainte-Marie,
Sainte-Suzanne, La Possession et Le Port, sur **Bien'ici**, **ParuVendu**, **Zimo**
(qui reprend aussi des annonces de Leboncoin), **EntreParticuliers**, **Figaro Immobilier**, **Superimmo**,
**Immobilier entre particuliers**, **Immo Transac** et les sites des agences du nord (Getim, Guy Hoquet, Les Flamboyants,
Urbanis, La Nouvelle Agence, GTI, Herren, Isautier, Sorim, OFIM). Sites d'agences : liste `SITES` dans `logements.py`.

Il garde seulement les logements qui peuvent ouvrir droit aux **aides au logement de la CAF** (AL ou APL) :
il écarte les locations de vacances ou de courte durée, les colocations, les chambres, et les annonces
où le propriétaire refuse la CAF. La pastille « CAF citée » indique que l'annonce parle des aides.

Chaque annonce montre les photos, le prix, le type, la surface, la commune et le quartier, les
caractéristiques (meublé, parking, varangue…), la description et un lien vers l'annonce d'origine.
Une même annonce publiée sur plusieurs sites n'apparaît qu'une fois.

- Prix maximum : `PRIX_MAX` dans `logements.py`. Communes : `COMMUNES` dans `logements.py`.
- Lancer une recherche tout de suite : onglet **Actions → Logements Nord Réunion → Run workflow**.
- Leboncoin, SeLoger, PAP et Logic-Immo bloquent la lecture automatique. Une partie de leurs annonces arrive
  quand même par Zimo et Bien'ici.
- Les pages d'annonce de Zimo sont protégées : pour ces annonces, l'appli montre une photo et le résumé,
  et le reste est sur le site d'origine.

## Notifications des nouveaux logements

Dès qu'un nouveau logement apparaît, une notification arrive sur le téléphone (appli gratuite **ntfy**,
sujet `logements974-w9y80xhxga`), avec la photo, le prix et les boutons « Voir l'annonce », « Appeler » et
« Ouvrir l'appli ». Rien n'est envoyé quand il n'y a pas de nouveau logement.

---

# 🍏 Apple 974 – produits Apple à La Réunion

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/apple/

**Toutes les 3 heures, de 6h à 22h (heure de La Réunion)**, GitHub relève les produits Apple **neufs,
reconditionnés et d'occasion** en vente **à La Réunion**, sur 14 sites de l'île : **iShop**, **Microstor**, **Phenix Store**,
**Darty Réunion**, **Leclerc (Leclic.re)**, **Delbos Informatique**, **TelROI**, **OrdiROI**, **Isleden**, **Zeop Store**,
**smart974**, **Pineapple**,
les magasins **Cash Express** de Saint-Pierre et Sainte-Clotilde, et les annonces **ParuVendu**.

**Notification de midi** : chaque jour vers 12h, une notification donne le nombre de produits Apple sortis en vente
dans les dernières 24 h et les liste (appli gratuite **ntfy**, sujet `apple974-hcmkgo9gki`).

- Catégories façon Apple Store (iPhone, Apple Watch, iPad, Mac, AirPods, TV et Maison, Accessoires) qui défilent
  de droite à gauche, puces d'accessoires (MagSafe, coques, bracelets, chargeurs, Apple Pencil…) et rangée des magasins.
- Annonces 2 par ligne, filtres **Neuf / Reconditionné / Occasion**, **prix** (min, max ou tranches),
  **rayon autour de moi** (position du téléphone ou commune choisie), vendeur, capacité, magasins ou particuliers, tri.
- **Recherche** (bouton loupe), menu **☰** avec favoris, panier et magasins, **actualiser** avec le bouton
  ou en tirant la page vers le bas.
- Fiche de chaque produit : photos, prix, état, caractéristiques (capacité, puce, écran, couleur, batterie…),
  description, magasins où le trouver avec distance et itinéraire, le même modèle chez les autres vendeurs,
  et le lien vers l'annonce d'origine.
- **Comparaison** (menu ☰) : 2 ou 3 produits côte à côte (puce, écran, appareil photo, autonomie, poids, prise,
  stockage, état, garantie, prix, vendeur), avec une explication simple de chaque ligne et un résumé « En bref ».
  Les composants viennent de la fiche technique de référence `apple_specs.json` (iPhone 11 à 17, AirPods, Apple Watch).
- Favoris et panier restent sur le téléphone. Le panier sert à comparer : l'achat se fait chez le vendeur.

Réglages : liste `SOURCES` et fonctions de chaque site dans `apple.py`, page dans `apple_page.html`.
Lancer une recherche tout de suite : onglet **Actions → Apple Réunion → Run workflow**.

Limites : Leboncoin (captcha anti-robot) et Facebook Marketplace (connexion obligatoire) bloquent la lecture
automatique ; la rubrique « Aussi sur » de l'appli ouvre directement leur recherche à La Réunion. SFR Réunion, Orange Réunion
et Easy Cash refusent aussi les robots. Le prix affiché « dès » est celui de la
version la moins chère. Pour Microstor et ParuVendu, la carte montre la commune, pas l'adresse exacte.


---

# ✈️ Vols 974 – vols directs La Réunion ⇄ France

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/vols/

**Toutes les 2 heures, jour et nuit**, GitHub relève sur **Google Flights** les **vols sans escale** entre La Réunion
(Saint-Denis Roland-Garros) et la France, **dans les deux sens** (Réunion → France et France → Réunion), **aller simple**, sur toutes les compagnies (Air France, Air Austral,
Corsair, French bee…), jour par jour sur environ 11 mois, avec Paris-CDG, Paris-Orly, Lyon, Marseille,
Bordeaux, Toulouse, Nantes, Montpellier, Nice, Lille et Strasbourg. Les prix demandés comprennent
**1 valise en soute et 1 valise cabine** par personne.

- Chaque vol : date, heures de départ et d'arrivée, aéroport, compagnie et numéro de vol, durée, avion, prix,
  et la baisse ou la hausse depuis le relevé précédent.
- **Qui part ?** : âge de chaque voyageur (adulte, enfant 2-11 ans, bébé), valises en plus, animaux (chat, chien,
  poids : cabine jusqu'à 8 kg avec le sac, soute au-delà). L'appli calcule le **prix total** pour tout le groupe.
- Choix du **sens** en haut (La Réunion → France par défaut) et date **« Vols à partir du »** (16 décembre par défaut).
- **Le meilleur prix de chaque compagnie** : le vol le moins cher de chaque compagnie, du moins cher au plus cher
  (toucher une compagnie pour ne voir qu'elle).
- **Calendrier** des prix (vert = moins cher), « le moins cher » en haut, filtres aéroport en France, compagnie, mois,
  heure de départ, tri par prix, date, heure ou durée.
- **Favoris** (cœur) et **panier** (total des vols choisis), gardés sur le téléphone. **Actualiser** avec le bouton
  ou en tirant la page vers le bas.
- **Prix exact** ouvre Google Flights avec les vrais voyageurs et les valises ; **Réserver** ouvre le site de la compagnie.

Réglages dans `vols.py` : aéroports `DEPARTS`, règles des compagnies `COMPAGNIES` (part enfant et bébé,
prix d'une valise en plus, animal en cabine ou en soute), nombre de jours `JOURS`. Page dans `vols_page.html`.
Lancer un relevé tout de suite : onglet **Actions → Vols Réunion → Run workflow**.

Limites : les prix viennent de Google Flights et peuvent avoir changé depuis le relevé. Les montants
enfants, bébés, valises en plus et animaux sont des **estimations** d'après les règles des compagnies, à vérifier
avant de payer. Le premier relevé complet du calendrier prend quelques passages (Paris d'abord).

---

# 🎓 Alternance 974 – alternance et emploi à La Réunion

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/alternance/

**Toutes les 2 heures, jour et nuit** (0h40, 2h40, 4h40… heure de La Réunion), GitHub relève les offres à La Réunion,
les plus récentes en tête. L'appli se met à jour toute seule à l'ouverture :

- **Alternance** (apprentissage, contrat de professionnalisation) : **La Bonne Alternance** (le site de l'État, qui reprend
  aussi France Travail, Hellowork, Jobteaser et d'autres), l'**API France Travail**, et les sites **HelloWork**, **Domtomjob**,
  **Meteojob**, **ParuVendu**, **StudentJob** et **l'Étudiant**. Les **entreprises qui recrutent souvent des alternants**
  apparaissent aussi, en « candidature spontanée ».
- **Emploi** (CDI, CDD, intérim, saisonnier) : API France Travail et les mêmes sites.

Une offre publiée sur plusieurs sites n'apparaît qu'une fois.

Dans l'appli :
- Onglets **Alternance / Emploi**, **barre de recherche** (métier, domaine, entreprise, commune), puces **domaine**
  (commerce, BTP, santé, informatique…), type (offre, candidature spontanée, CDI, CDD, intérim…), niveau (CAP à Bac+5).
- **Autour de moi** : position du téléphone ou commune, et **rayon** de 2 km à toute l'île. **Carte** de toutes les
  offres avec le cercle du rayon.
- **Fiche** de chaque offre : contrat, début, durée, niveau, salaire, description, compétences, entreprise,
  **téléphone, email, site, lien pour postuler**, carte **Google Maps** de l'entreprise et **itinéraire**.
- **Mon CV** (bouton 📄) : on dépose son CV une fois, il reste sur le téléphone. **Envoyer mon CV** le joint au mail
  ou au message (Mail, Gmail, WhatsApp…) avec le texte de candidature. Sinon, « Postuler » ouvre le formulaire du site.
- **Lettre de motivation** (menu ☰ ou dans une fiche) : on remplit poste, formation, CFA, rythme, qualités et
  expériences, la lettre s'écrit toute seule (3 versions), on la modifie, la copie, la partage ou l'enregistre en PDF.
  Gardée pour une offre, elle part avec le CV.
- **Notifications** (bouton 🔔) : alerte sur le téléphone à chaque nouvelle offre qui correspond aux choix
  (alternance et/ou emploi, domaines, rayon). Sur iPhone, installer d'abord l'appli sur l'écran d'accueil.
- **Mes candidatures** (envoyée, relancée, entretien…), **favoris**, **actualiser** avec ↻ ou en tirant la page vers le bas.
- **Salaire** affiché sur chaque annonce, tri par salaire, **Filtres** : débutants acceptés, salaire indiqué, salaire minimum,
  télétravail, temps partiel, sans permis exigé, publiées depuis 24 h / 7 jours / 30 jours.
- **Formation** : choisir sa formation parmi les CAP, bacs pro, BTS, BUT, licences / bachelors et masters / écoles
  d'ingénieur. L'appli montre d'abord les offres qui citent cette formation, puis les alternances et les emplois dont le
  métier lui correspond. Taper « BTS MCO » ou « CAP cuisine » dans la recherche active aussi le filtre.
- **Masquer** une offre, offres **déjà vues** signalées, **partager** une offre, **créer une alerte** depuis sa recherche.
- Dans chaque offre : **avis sur l'entreprise**, **vérifier l'entreprise** (annuaire officiel), trajet **en voiture ou en bus**,
  et un avertissement quand l'annonce ressemble à une arnaque (argent à verser…).
- **Le guide** : simulateur de salaire d'apprenti et de contrat pro (SMIC 2026), aides (permis, Mobili-Jeune, CAF),
  droits, conseils CV et entretien, arnaques, formations en alternance. L'appli marche aussi hors connexion.
- **Aussi sur** (menu ☰) : Indeed, LinkedIn, Leboncoin, Facebook, Welcome to the Jungle, Jobteaser, Apec…
  s'ouvrent directement sur la recherche à La Réunion (ces sites bloquent la lecture automatique).

## Clés à ajouter (gratuites) — sans elles, seuls les sites d'emploi sont lus

Dans GitHub : **Settings → Secrets and variables → Actions → New repository secret**.

1. `LBA_API_TOKEN` : créer un compte sur https://api.apprentissage.beta.gouv.fr, puis « Obtenir un jeton ».
   C'est la source principale pour l'alternance.
2. `FT_CLIENT_ID` et `FT_CLIENT_SECRET` : créer une application sur https://francetravail.io et y ajouter
   l'API **« Offres d'emploi v2 »**. C'est la source principale pour l'emploi.
3. Les notifications utilisent la clé `VAPID_PRIVATE_KEY` déjà en place pour l'appli Montres.
4. **Alertes e-mail** (Indeed, LinkedIn, Leboncoin, Welcome to the Jungle, Jobteaser, Apec, Monster…) : ces sites
   bloquent la lecture automatique, mais envoient des alertes par mail. Crée une boîte Gmail réservée à l'appli,
   active la validation en deux étapes puis crée un **mot de passe d'application** (Compte Google → Sécurité).
   Sur chaque site, crée une alerte « alternance » (et une « emploi ») à **La Réunion** avec cette adresse.
   Ajoute les secrets `ALERTES_EMAIL` (l'adresse) et `ALERTES_MOT_DE_PASSE` (le mot de passe d'application).
   Autre messagerie : ajoute aussi `ALERTES_IMAP` (ex. `imap.mail.yahoo.com`). L'appli lit les alertes des
   30 derniers jours à chaque recherche et met les offres sur le site ; elle ne modifie ni n'envoie aucun mail.

Puis **Actions → Alternance Réunion → Run workflow** pour lancer la première recherche.

Réglages dans `alternance.py` : zone (`ZONES`), sites d'emploi (`SITES`), domaines (`DOMAINES`). Page dans `alternance_page.html`.

Limites : les CV et lettres restent sur le téléphone (rien n'est envoyé sans toi). La plupart des offres ne donnent pas
l'email du recruteur : on passe alors par « Postuler ». Quand une offre n'a que la commune, la carte montre le centre
de la commune.

---

# 📅 Planning équipe

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/planning/

Plannings de l'équipe (zone publique / zone réservée), jours de CFA des alternants, congés et absences,
génération à partir du planning modèle, historique, exports PDF / Excel / CSV.

- Au premier lancement, touchez **Importer ces données** : l'équipe, les zones, le modèle et le calendrier
  du CFA s'installent, puis les données restent sur le téléphone. Pas de code d'accès.
- L'**assistant IA** et le partage avec l'équipe sont dans la version Claude :
  https://claude.ai/artifact/GqCvGUNogmGmept7ND8mdY
- Installer : ouvrir le lien dans **Safari** → **Partager** → **Sur l'écran d'accueil**.
- Code source, tests et détails : dossier `planning/` (voir `planning/README.md`).

---

# 🏡 Seb Immo

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/immo/
(version Claude : https://claude.ai/artifact/2Bg3yFCpd15pLLDdHewmzm)

Gestion des dossiers clients en immobilier, sur téléphone et sur PC (menu ☰ en haut à gauche sur téléphone,
menu fixe à gauche sur PC).

- **Dossiers** à l'infini : client (téléphone, email), type (achat, vente, location), le bien. La liste des
  papiers à réunir (carte d'identité, livret de famille, bulletins de salaire, titre de propriété…) se crée
  toute seule selon le type ; on peut en ajouter ou en retirer.
- **Cocher** un papier quand il est reçu, ou le ranger en photo / PDF avec le trombone (il se coche tout seul).
- Classement automatique : **à traiter** (rien reçu), **en cours** (une partie reçue), **finis** (tout reçu ou clôturé).
- **Relances** : message prêt avec la liste des papiers manquants, envoyé en un appui par SMS, WhatsApp ou email.
  L'accueil liste les clients à relancer (sans nouvelles depuis 7 jours, réglable).
- **Relances automatiques** (menu ☰) : avec un compte **Brevo** (clé API collée dans l'appli), l'appli envoie elle-même
  les SMS (et les mails une fois l'adresse d'envoi remplie) aux clients à qui il manque des papiers, quand elle est ouverte
  sur l'adresse github.io. 3 relances au plus par client, de 8h à 19h, pas le dimanche (réglable).
- **Importer mes dossiers** (menu ☰) : on dépose son dossier clients existant (sous-dossiers, photos, PDF, tableau CSV).
  L'appli range chaque fichier dans le bon client et le bon papier (par l'IA dans la version Claude, sinon d'après les noms),
  montre le résultat à corriger, puis « Tout ranger » crée les dossiers, qui se classent tout seuls.
- **Dossiers en attente** : bouton « Mettre en attente » dans un dossier (raison, date de reprise) ; plus de relances,
  le dossier revient sur l'accueil à la date de reprise.
- **Terrains à acheter** (menu ☰) : les terrains à vendre de la semaine, à part des maisons et appartements.
- Filtres des biens et des terrains : zone (Nord, Ouest, Sud, Est, d'après le code postal), commune, prix minimum et maximum,
  surface, pièces, tri (bonnes affaires, prix, prix au m², plus récentes). Les filtres restent en mémoire sur l'appareil.
- **Assistant IA** (version Claude) : répond aux questions sur l'appli et les dossiers, et peut cocher un papier,
  ajouter un papier, noter un rendez-vous, créer un dossier ou chercher un bien. Il ne supprime rien et n'envoie rien.
- **Aide** : les questions courantes, réponse en un appui.
- **Agent de maintenance** : une tâche planifiée Claude vérifie chaque lundi que la recherche des biens marche,
  répare `immo.py` si besoin et propose la correction.
- **Mes biens** : prix affiché, prix d'achat, frais, prix de vente, commission, ce que chaque
  vente a rapporté, total de l'année.
- **Biens achetables** : chaque lundi vers 10h, `immo.py` lit les maisons, appartements et terrains à vendre à
  La Réunion sur Bien'ici et met en tête les moins chers au m² par rapport à leur commune (`docs/immo/biens.json`).
  Lancer tout de suite : onglet **Actions → Biens à vendre Réunion → Run workflow**.

Les dossiers restent sur l'appareil (menu Réglages → Sauvegarde pour les copier vers un autre appareil).
Page dans `immo_page.html` ; `docs/immo/index.html` est la même page avec l'en-tête de l'appli installable.

---

# 🌺 Nanas:Vanille

Site : https://camiliangrignon8002-sudo.github.io/montres-reunion/nanas-vanille/
(version Claude, avec comptes, galerie, articles et prix, liste des producteurs : https://claude.ai/artifact/Ufv6VwoTMugUXX9cYMEmKs)

Site vitrine des boutiques Nanas Vanille (Saint-Denis et Saint-Pierre), l'art et le terroir de La Réunion.

- Produits 2 par rangée, recherche (loupe), favoris (cœur), fiche de chaque rayon.
- Menu ☰ : produits, favoris, mon compte, nos producteurs, notre histoire, nos 2 boutiques (horaires, carte, Google Maps).
- Sur l'adresse github.io, les favoris restent dans le navigateur. Les comptes, la galerie photo, les articles avec
  leurs prix et la liste partagée des producteurs ne fonctionnent que dans la version Claude.
- Fichier : `docs/nanas-vanille/index.html`.

---

# 🥫 Index des canettes (Red Bull)

Site : https://camiliangrignon8002-sudo.github.io/montres-reunion/redbull/

Étude de design. Fichiers : `docs/redbull/index.html` (page) et `docs/redbull/can3d.js` (canettes en 3D, Three.js embarqué dans `vendor/`).

Site de fan non officiel : 15 canettes Red Bull, goût par goût. La page s'ouvre sur une canette, on choisit son goût
(rangée du bas, flèches du clavier ou bouton en haut à droite), puis chaque défilement change la scène :

1. la couleur du goût envahit l'écran depuis la canette, avec son nom en géant ;
2. le goût : une vague de liquide monte, barres du profil ;
3. l'énergie : éclairs autour de la canette, anneaux, chiffres qui comptent (250, 355 ou 473 ml) ;
4. les ingrédients tournent autour de la canette, explosion de couleurs ;
5. trois bandeaux de texte géants qui défilent en sens inverse ;
6. la canette se couche, tableau des valeurs pour 100 ml ;
7. toute la gamme défile à l'horizontale ;
8. bon à savoir et goût suivant. En dessous : un comparatif.

La canette suit la souris, s'écrase un peu quand on défile vite, les bulles accélèrent, un reflet la balaie.

- **Canettes** : face = photo découpée dans les fiches fournies (`docs/redbull/canettes/`), dos recomposé en net avec les vraies mentions du dos (code-barres, recyclage, 250 ml). Page épurée : la canette tourne sur elle-même au défilement, flèches pour changer de goût.
  Si une photo manque, la page montre une canette dessinée en code.
- Lien direct vers un goût : `#blue-edition` à la fin de l'adresse.
- Goûts et chiffres (indicatifs) : tableau `F` au début du script.

---

# ⌚ Monalex

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/monalex/ (adresse visée : https://monalexcamilian.com, voir plus bas)

Trouver une montre **et un détaillant officiel Rolex** à **Monaco**, puis en **France**, en **Europe** et **dans le monde**
(onglets en haut de la liste, distances depuis Monaco ou « Autour de moi »). Présentation blanche, vert poker et or : tous les éléments verts ont un effet soleillé (comme un cadran), dont les reflets tournent quand on fait défiler la page (désactivé avec « Réduire les animations »).

- **Détaillants officiels (réels)** : 27 détaillants relevés sur rolex.com et sur leurs sites le 14 novembre 2026
  (Monaco, Paris, Cannes, Nice, Saint-Tropez, Courchevel, Marseille, Lyon, Genève, Zurich, Londres, Madrid, Barcelone,
  Dubaï, Miami, Tokyo), avec adresse, téléphone, horaires quand ils sont publiés et lien vers la source. Fichier
  `docs/monalex/detaillants.json` : on ajoute une boutique en ajoutant une ligne. Rolex en compte plus de mille ; seuls
  ceux dont l'adresse a pu être confirmée sont dans la liste.
- **Annonces des boutiques** (relevées **toutes les 2 heures** par `monalex.py`, tâche `.github/workflows/monalex.yml`) :
  17 boutiques de montres qui vendent des Rolex (Genève, Monaco, Nice, Cannes, Paris, Londres), liste `BOUTIQUES` dans `monalex.py`.
  Le robot reconnaît les boutiques Shopify, WooCommerce et les fiches produit standard ; il garde seulement les Rolex disponibles
  avec au moins une photo nette (1200 px quand la taille est connue), chaque photo une seule fois ; il respecte le robots.txt de
  chaque site. Pas de petites annonces entre particuliers ni de places de marché. Les photos restent hébergées chez la boutique,
  avec son nom et un lien vers l'annonce. Lancer à la main : **Actions → Monalex → Run workflow**. L'appli ouverte se met aussi
  à jour toutes les 2 heures.
- **Montres en 3D** (Three.js, comme le site Red Bull) : sur l'accueil et en haut de chaque collection ; elles tournent seules à la
  cadence de l'écran, plus vite au défilement, et se manipulent au doigt (`docs/monalex/watch3d.js`). **Vraie Daytona** : déposer un
  modèle 3D sous licence dans `docs/monalex/models/daytona.glb` (voir `models/LISEZ-MOI.txt`), il remplace le modèle dessiné.
- **Daytona 126500LN en 3D** (`docs/monalex/daytona3d.js`) : modélisée pièce par pièce d'après les vues de référence — boîtier 40 mm et cornes galbées, lunette céramique noire avec échelle tachymétrique, cadran blanc à trois compteurs noirs, index et aiguilles en relief, couronne et poussoirs vissés cannelés, fond bombé, bracelet Oyster (maillons brossés et polis) et fermoir ; sans logo ni nom de marque.
- **Pages des collections** (`#c/submariner`, etc., depuis les cartes de collection et le pied de page) : grand visuel et titre, carrousel des modèles à faire glisser avec pastilles de matière, favoris et « Découvrir ce modèle », gros plan « Découvrir les caractéristiques », « Aller plus loin » (où l'acheter, fiche technique, alerte, toutes les références), « Suivant » vers la collection d'après, barre flottante du nom de la collection pour naviguer.
- **Carte des boutiques** (accueil, vue Carte, et page Détaillants officiels) : carte claire pleine largeur, épingles blanches avec le cadran Monalex, regroupées avec leur nombre quand elles sont proches (on touche pour zoomer), barre « Trouver une boutique » avec « Autour de moi », panneau « Résultats » avec liste dépliable et choix Détaillants officiels / Centres de service.
- **Cartes au choix** sur chaque fiche : plan stylisé (tons verts et or), Google Maps, vue satellite Google, bouton
  **Google Earth 3D** (s'ouvre en vue inclinée sur l'adresse), et itinéraire Google, Plans ou Waze.
  Avec une clé Google Maps (`googleMapsKey` en haut de `app.js`), le plan devient une carte Google aux couleurs de l'appli.
- **Uniquement des sources officielles** : le catalogue Rolex actuel (26 références, caractéristiques d'après rolex.com,
  lien vers la page officielle pour le prix public) et les détaillants officiels. Aucun site d'occasion, de particuliers
  ou de petites annonces. Rolex ne publie pas le stock de ses détaillants : la disponibilité se confirme en boutique.
- **Filtres sur tout** : collection, état (neuve, ou Rolex Certified Pre-Owned des détaillants officiels), couleur du cadran,
  matériau, diamètre, lunette, bracelet, fonctions (chronographe, 2e fuseau, date, jour-date, calendrier, plongée),
  étanchéité minimum, prix (quand il est publié), zone.
- **Alertes** : « Créer une alerte » enregistre la recherche ; une notification arrive quand une nouvelle montre y correspond.
  « M'alerter pour cette montre » sur chaque fiche (disponibilité, prix). Liste et gestion dans « Notifications ».
  entretien (Rolex, horloger indépendant, inconnu), pièces changées, papiers, boîte, garantie, fiche technique.
- **Compte** (gardé sur le téléphone) : favoris, montres suivies (alerte prix et statut), demandes aux vendeurs et
  détaillants avec le temps de réponse mesuré.
- **Rafraîchir** : tirer la page vers le bas, ou « Rafraîchir les annonces » dans le menu.
- **Polices** : Cormorant Garamond (titres) et EB Garamond (texte), hébergées avec le site (`docs/monalex/fonts/`, licence libre OFL). Adobe Garamond est prise en premier si un kit Adobe Fonts est ajouté. La police Rolex n'est pas disponible au public.
- **Cookies** : bandeau Accepter / Refuser / En savoir plus. Seul Google Maps (onglets Google Maps et Satellite) dépose des cookies, et ne s'affiche qu'avec l'accord ; « Gérer les cookies » en bas de page.
- **Notifications** : page dédiée (menu), activation sur le téléphone, liste des changements de prix et de statut des montres suivies.
- **Photos** : seules les photos d'au moins 1200 px de large sont gardées, et chaque photo une seule fois (même adresse ou miniature de la même image).
- **Sources** : colonne « Sources » en bas du site et page Sources (catalogue, détaillants officiels par pays, boutiques par pays, cartes, polices et outils), chaque source avec son lien. Droits d'auteur « © Monalex · Camilian » en bas de chaque page.
- **Pages** : À propos (fonctionnement, sources, données personnelles, mentions) ; fenêtre de confirmation avant suppression du compte ; chargement avec cartes animées.
- **Daytona en 3D** (`docs/monalex/daytona/`, lien « Daytona en 3D » sur l'accueil et sur la page Cosmograph Daytona) : reproduction 3D interactive et interprétative de la 126500LN, construite entièrement en code avec Three.js, un module par pièce dans `daytona/js/` (`case`, `bezel`, `dial`, `hands`, `crown`, `pushers`, `bracelet`, `clasp`, `movement`, `glass`, `materials`, `textures`, `lighting`, `camera`, `animations`, `explode`, `ui`, `main`). Dimensions en millimètres dans `dims.js`, chacune marquée « officiel » ou « estimé ». Commandes : rotation automatique (pause, vitesse), 17 vues, chronographe (départ, arrêt, remise à zéro, poussoirs animés), fermoir Oysterlock et Easylink, modes Authentique (fond acier) et Technique (fond saphir pédagogique, ralenti), vue éclatée, réinitialisation ; toucher une pièce affiche son nom et ses caractéristiques. Le mouvement est une interprétation inspirée du calibre 4131, pas une copie certifiée. `?marquages=0` retire les inscriptions du cadran ; `?test` coupe la boucle de rendu (tests automatisés).
- Logo Monalex : `docs/monalex/img/` (logo complet, cadran seul, mot « MONALEX », image de partage) ; icônes de l'écran d'accueil tirées du cadran.
- Projet non affilié à Rolex SA : pas de logo ni de photo Rolex.

## Monalex sur monalexcamilian.com

1. Acheter le nom de domaine `monalexcamilian.com` (OVH, Gandi, Google Domains, Namecheap…).
2. Comme ce dépôt publie déjà plusieurs applis, mettre Monalex dans un dépôt à part (par exemple `monalex`) avec GitHub Pages.
3. Dans ce dépôt : Settings → Pages → Custom domain → `monalexcamilian.com` (GitHub crée le fichier `CNAME`), cocher « Enforce HTTPS ».
4. Chez le vendeur du domaine, ajouter les enregistrements DNS de GitHub Pages : quatre `A` vers 185.199.108.153, 185.199.109.153,
   185.199.110.153, 185.199.111.153, et un `CNAME` `www` vers `camiliangrignon8002-sudo.github.io`.

---

# ✅ Décompte (94 personnes)

Appli : https://camiliangrignon8002-sudo.github.io/montres-reunion/decompte/

Un grand compteur « 94 sur 94 ». Chaque personne ouvre le lien sur son téléphone et peut appuyer
**jusqu'à 10 fois** sur **C'est fait** (pour elle et pour d'autres, chaque appui s'affiche à l'instant même sur un téléphone lent ; « Il te reste X appuis » s'affiche sous le bouton) : le chiffre baisse **en direct pour tout le monde** (moins d'une seconde),
et il reste enregistré : actualiser ne le remet jamais à 94. Aucun compte, aucune connexion.
« Annuler » retire un de ses propres appuis. Nombre d'appuis : `MAX` dans `docs/decompte/index.html`.

- **Remettre à 94** : impossible depuis la page, pour personne. Il faut le demander à Claude,
  en lui donnant les clés du compteur (gardées hors du dépôt, qui est public). Claude augmente alors `tour` de 1
  et remet `plus` et `moins` à 0. Si les clés sont perdues : changer `NS` dans `docs/decompte/index.html` et
  `decompte.py` pour un nouveau nom, puis créer les compteurs `plus` (0), `moins` (0) et `tour` (1) sur Abacus
  (`/create/<nom>/<compteur>?initializer=…`).
- **Changer le total** : `TOTAL` dans `docs/decompte/index.html` (et dans `decompte.py`).
- Le compteur est hébergé sur **Abacus** (abacus.jasoncameron.dev, gratuit, sans compte), espace
  `decompte974-hfphg66cxew0` : `plus` (+1 à chaque « C'est fait »), `moins` (+1 à chaque « Annuler »),
  nombre de « oui » = plus − moins, et `tour` (change à chaque remise à 94). La page ne contient aucune clé.
  Le workflow **Décompte (garder en vie)** (`decompte.py`) le relit chaque lundi et affiche l'état.
- Les appuis de chaque téléphone sont retenus par le navigateur. Effacer ses données de navigation
  ou changer de téléphone permettrait de compter deux fois.
- Quelqu'un de très bricoleur pourrait appeler le compteur sans passer par la page et le fausser ; il ne peut pas le remettre à 94.
- Abacus accepte 30 demandes par 10 s par connexion internet : largement assez quand chacun appuie de chez soi.
