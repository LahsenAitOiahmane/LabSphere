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
};
