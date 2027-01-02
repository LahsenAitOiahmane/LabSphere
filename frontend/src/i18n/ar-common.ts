/** Arabic texts shared by the whole interface: shell, menus, errors. */
export const arCommon: Record<string, string> = {
  // Shell (App.tsx)
  Pilotage: 'القيادة',
  Laboratoire: 'المختبر',
  Suivi: 'المتابعة',
  'Suivi des équipements du CAC': 'تتبع معدات المركز',
  'Santé de la plateforme': 'حالة المنصة',
  'Fiche de vie': 'سجل حياة الجهاز',
  Module: 'وحدة',
  'Disponibilité des services et de la gateway':
    'توفر الخدمات وبوابة الواجهة البرمجية',
  Plateforme: 'المنصة',
  'Exemples fictifs — équipements': 'أمثلة وهمية — المعدات',
  'Ouvrir la recherche de démonstration, sans API':
    'فتح البحث التجريبي، دون واجهة برمجية',
  Démonstration: 'عرض تجريبي',
  'Exemple fictif — fiche de vie et étiquette QR':
    'مثال وهمي — سجل حياة الجهاز وملصق QR',
  'Ouvrir une fiche de vie de démonstration, sans API':
    'فتح سجل حياة تجريبي، دون واجهة برمجية',
  'Chargement de LabSphere…': 'جارٍ تحميل LabSphere…',
  'CAC · Université Cadi Ayyad': 'مركز التحاليل والتوصيف · جامعة القاضي عياض',
  'Visiteur démonstration': 'زائر العرض التجريبي',
  'Utilisateur LabSphere': 'مستخدم LabSphere',
  'Ouvrir la navigation': 'فتح القائمة',
  'Ouvrir la palette de commandes': 'فتح لوحة الأوامر',
  'Fermer la navigation': 'إغلاق القائمة',
  'Déplier le menu': 'توسيع القائمة',
  'Replier le menu': 'طي القائمة',
  'Déplier le menu (Ctrl+B)': 'توسيع القائمة (Ctrl+B)',
  'Replier le menu (Ctrl+B)': 'طي القائمة (Ctrl+B)',
  'Fil d’Ariane': 'مسار التنقل',
  'Rechercher un module ou une action': 'البحث عن وحدة أو إجراء',
  Rechercher: 'بحث',
  Développement: 'بيئة التطوير',
  'Accès non autorisé': 'وصول غير مسموح به',
  'Le module {name} n’est pas disponible pour le rôle {role}. Le serveur refuserait de toute façon ces données.':
    'وحدة {name} غير متاحة لدور {role}. وسيرفض الخادم هذه البيانات في جميع الأحوال.',
  'Votre compte n’a pas encore de rôle LabSphere. Demandez à la Direction de vous en attribuer un.':
    'لا يملك حسابك أي دور في LabSphere بعد. اطلب من الإدارة أن تمنحك دورًا.',
  'Revenir à mon espace': 'العودة إلى فضائي',
  'Voir une fiche de vie d’exemple': 'عرض سجل حياة نموذجي',
  'Jeu d’exemples fictifs · aucune API appelée':
    'مجموعة أمثلة وهمية · دون استدعاء أي واجهة برمجية',
  'Registre connecté à PostgreSQL': 'السجل متصل بقاعدة PostgreSQL',

  // Sign-in (auth.ts, useSession.ts, AuthGate.tsx)
  'Configuration OIDC indisponible.': 'إعدادات OIDC غير متاحة.',
  'Configuration OIDC incomplète.': 'إعدادات OIDC غير مكتملة.',
  'OIDC déployé exige une URL HTTPS publique.':
    'يتطلب OIDC المنشور عنوان HTTPS عموميًا.',
  'Session expirée. Reconnectez-vous.': 'انتهت الجلسة. سجّل الدخول من جديد.',
  'Connectez-vous pour accéder aux équipements.':
    'سجّل الدخول للوصول إلى المعدات.',
  'Connexion indisponible. Vérifiez Keycloak puis réessayez dans quelques instants.':
    'تسجيل الدخول غير متاح. تحقق من Keycloak ثم أعد المحاولة بعد لحظات.',
  'Impossible de démarrer la connexion OIDC.':
    'تعذر بدء تسجيل الدخول عبر OIDC.',
  'Déconnexion indisponible. Réessayez.':
    'تسجيل الخروج غير متاح. أعد المحاولة.',
  'Vérification de la session sécurisée…': 'جارٍ التحقق من الجلسة الآمنة…',
  'Connexion à Keycloak et préparation de votre périmètre.':
    'الاتصال بـ Keycloak وتحضير نطاق صلاحياتك.',
  'Connexion indisponible': 'تسجيل الدخول غير متاح',
  'Accès sécurisé · CAC-UCA': 'وصول آمن · CAC-UCA',
  'Connexion requise': 'تسجيل الدخول مطلوب',
  'Connectez-vous avec votre compte LabSphere pour accéder au module {moduleName}. Vous ne verrez que les données de votre pôle et de votre rôle.':
    'سجّل الدخول بحسابك في LabSphere للوصول إلى وحدة {moduleName}. لن ترى إلا بيانات قطبك ودورك.',
  'Se connecter à LabSphere': 'تسجيل الدخول إلى LabSphere',
  'Droits vérifiés par le serveur': 'الصلاحيات يتحقق منها الخادم',
  'Session conservée en mémoire uniquement': 'الجلسة محفوظة في الذاكرة فقط',

  // Command palette
  'Palette de commandes': 'لوحة الأوامر',
  'Rechercher un module ou une action…': 'ابحث عن وحدة أو إجراء…',
  Échap: 'Esc',
  'Aucun résultat pour « {query} ». Essayez « stock », « étalonnage » ou « santé ».':
    'لا توجد نتائج لـ « {query} ». جرّب « المخزون » أو « المعايرة » أو « الحالة ».',
  naviguer: 'تنقّل',
  ouvrir: 'فتح',
  palette: 'اللوحة',

  // User menu
  'Sans rôle': 'بدون دور',
  'Compte : {name}, {roleLabel}': 'الحساب: {name}، {roleLabel}',
  'Aucun pôle attribué': 'لا يوجد قطب مسند',
  'Quitter la démonstration': 'مغادرة العرض التجريبي',
  'Se déconnecter': 'تسجيل الخروج',

  // Shared components (ui.tsx)
  Vous: 'أنت',
  'Compte {slice}': 'حساب {slice}',
  Copier: 'نسخ',
  Copié: 'تم النسخ',
  'Le chargement a échoué. Réessayez dans quelques instants.':
    'فشل التحميل. أعد المحاولة بعد لحظات.',
  'Session expirée': 'انتهت الجلسة',
  'Impossible de charger les données': 'تعذر تحميل البيانات',
  'Identifiant de requête': 'معرّف الطلب',
  'Recharger la session': 'إعادة تحميل الجلسة',
  'Chargement des données…': 'جارٍ تحميل البيانات…',
  'Pagination des résultats': 'ترقيم صفحات النتائج',
  'résultats · page {page} sur {pages}': 'نتيجة · الصفحة {page} من {pages}',
  'résultat · page {page} sur {pages}': 'نتيجة · الصفحة {page} من {pages}',
  'Données fictives {module}': 'بيانات وهمية {module}',
  '{module} · maquette explicitement fictive': '{module} · نموذج وهمي صراحةً',
  'Fermer le panneau': 'إغلاق اللوحة',

  // Roles (permissions.ts)
  Directeur: 'المدير',
  Utilisateur: 'مستخدم',
  'Pilote tout le centre : indicateurs, registre complet, archives et référentiels.':
    'يقود المركز بأكمله: المؤشرات، السجل الكامل، الأرشيف والمراجع.',
  'Consulte tous les pôles, décide de la conformité des étalonnages et suit les non-conformités.':
    'يطّلع على جميع الأقطاب، ويقرر مطابقة المعايرات ويتابع حالات عدم المطابقة.',
  'Gère les équipements, les interventions et les plans de son pôle.':
    'يدير معدات قطبه وتدخلاته وخططه.',
  'Déclare et réalise les interventions, saisit les mesures et les sorties de stock de son pôle.':
    'يصرّح بالتدخلات وينجزها، ويسجّل القياسات وصرف المخزون في قطبه.',
  'Consulte les équipements de son pôle, les documents et les alertes.':
    'يطّلع على معدات قطبه والوثائق والتنبيهات.',

  // API errors (gateway.ts)
  'La requête est invalide. Vérifiez les champs.':
    'الطلب غير صالح. تحقق من الحقول.',
  'Accès refusé. Votre rôle ou votre pôle ne couvre pas cette ressource.':
    'تم رفض الوصول. دورك أو قطبك لا يشمل هذا المورد.',
  'Ressource introuvable.': 'المورد غير موجود.',
  'Conflit : rechargez la fiche avant de réessayer (version ou doublon).':
    'تعارض: أعد تحميل البطاقة قبل المحاولة من جديد (نسخة أو تكرار).',
  'La transition demandée est invalide.': 'الانتقال المطلوب غير صالح.',
  'La requête a échoué (HTTP {status}).': 'فشل الطلب (HTTP {status}).',
  'API inaccessible. Vérifiez la gateway et le service concerné.':
    'تعذر الوصول إلى الواجهة البرمجية. تحقق من البوابة والخدمة المعنية.',

  // Language selector and charts
  Langue: 'اللغة',
  'Utilisez les flèches gauche et droite pour lire les valeurs mois par mois.':
    'استخدم السهمين الأيسر والأيمن لقراءة القيم شهرًا بشهر.',
  Légende: 'مفتاح الرسم',

  // Offline demonstration mode (offline.ts, offlineMocks.ts, LandingPage, App)
  'Compte hors ligne': 'حساب دون اتصال',
  'Hors ligne': 'دون اتصال',
  'Quitter le mode hors ligne': 'الخروج من وضع عدم الاتصال',
  'Hors ligne — données fictives': 'دون اتصال — بيانات وهمية',
  'Mode hors ligne : données fictives de démonstration, consultation seule. Les données réelles reviennent dès que le serveur répond.':
    'وضع عدم الاتصال: بيانات وهمية للعرض، للاطلاع فقط. تعود البيانات الحقيقية بمجرد استجابة الخادم.',
  'Mode hors ligne — jeu d’exemples fictifs':
    'وضع عدم الاتصال — مجموعة أمثلة وهمية',
  'Saisissez un identifiant et un mot de passe de démonstration.':
    'أدخل معرّفًا وكلمة مرور للعرض التجريبي.',
  'Mode hors ligne': 'وضع عدم الاتصال',
  'Le serveur LabSphere est injoignable. Connectez-vous avec un compte de démonstration local pour explorer l’application avec des données fictives. Aucun identifiant n’est envoyé ni vérifié par un serveur.':
    'تعذر الوصول إلى خادم LabSphere. سجّل الدخول بحساب عرض محلي لاستكشاف التطبيق ببيانات وهمية. لا يُرسل أي معرّف ولا يتحقق منه أي خادم.',
  'Identifiant de démonstration': 'معرّف العرض التجريبي',
  'Mot de passe de démonstration': 'كلمة مرور العرض التجريبي',
  'Se connecter hors ligne': 'تسجيل الدخول دون اتصال',
  'Données fictives uniquement, aucune donnée réelle du laboratoire.':
    'بيانات وهمية فقط، لا توجد أي بيانات حقيقية للمختبر.',
  'Consultation seule : les modifications nécessitent le serveur.':
    'للاعطّلاع فقط: التعديلات تتطلب الخادم.',
  'Dès que le serveur répond, l’application recharge les données réelles.':
    'بمجرد استجابة الخادم، يعيد التطبيق تحميل البيانات الحقيقية.',
  'Mode hors ligne : consultation uniquement. Reconnectez-vous au serveur pour modifier les données.':
    'وضع عدم الاتصال: للاعطّلاع فقط. أعد الاتصال بالخادم لتعديل البيانات.',
  'Dérive du signal observée lors du contrôle quotidien du spectromètre Raman.':
    'انحراف في الإشارة لوحظ أثناء الفحص اليومي لمطياف رامان.',
  'Maintenance préventive trimestrielle : purge des lignes et remplacement des joints.':
    'صيانة وقائية فصلية: تنظيف الأنابيب واستبدال الحشوات.',
  'Joints remplacés, purge et test de fuite conformes.':
    'استُبدلت الحشوات، والتنظيف واختبار التسرب مطابقان.',
  'Camera du microscope électronique indisponible après une coupure secteur.':
    'كاميرا المجهر الإلكتروني غير متاحة بعد انقطاع التيار الكهربائي.',
  'Alimentation stabilisée remplacée et calibration rapide effectuée.':
    'استُبدل مزوّد الطاقة المستقر وأُجريت معايرة سريعة.',
  'Entretien trimestriel HPLC': 'صيانة فصلية لجهاز HPLC',
  'Contrôle annuel du laser Raman': 'فحص سنوي لليزر رامان',
  'Étalonnage spectral': 'معايرة طيفية',
  'Vérification des débits': 'التحقق من معدلات التدفق',
  'En attente de la décision qualité.': 'في انتظار قرار الجودة.',
  'Contrôle magnétique': 'فحص مغناطيسي',
  'Une non-conformité a été ouverte.': 'تم فتح حالة عدم مطابقة.',
  'Décalage spectral': 'الانزياح الطيفي',
  Débit: 'معدل التدفق',
  'Écart de mesure supérieur à la tolérance sur le contrôle magnétique.':
    'فرق القياس يتجاوز التسامح في الفحص المغناطيسي.',
  'Alimentation instable.': 'مزوّد الطاقة غير مستقر.',
  'Résultats du 21 au 28 octobre à réévaluer avant toute publication.':
    'نتائج الفترة من 21 إلى 28 أكتوبر يجب إعادة تقييمها قبل أي نشر.',
  'Joint usé détecté lors de la maintenance préventive.':
    'حشوة مستهلكة اكتُشفت أثناء الصيانة الوقائية.',
  'Usure normale.': 'اهتراء طبيعي.',
  'Acétonitrile HPLC': 'أسيتونيتريل HPLC',
  Inflammable: 'قابل للاشتعال',
  'Oxydants forts': 'مؤكسدات قوية',
  'Gants nitrile taille M': 'قفازات نيتريل مقاس M',
  'Kit de joints HPLC': 'طقم حشوات HPLC',
  'Préparation analytique': 'تحضير تحليلي',
  'Remplacer l’alimentation stabilisée.': 'استبدال مزوّد الطاقة المستقر.',
  'Certificat de démonstration — spectromètre Raman':
    'شهادة عرض تجريبي — مطياف رامان',
  'Acétonitrile sous le seuil de réapprovisionnement.':
    'الأسيتونيتريل تحت حد إعادة التزويد.',
  Spectrométrie: 'القياس الطيفي',
  Chromatographie: 'الكروماتوغرافيا',
  'Cette fonction n’est pas disponible en mode hors ligne.':
    'هذه الوظيفة غير متاحة في وضع عدم الاتصال.',
};
