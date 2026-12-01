/** Arabic texts of the public page, module list and platform health. */
export const arLanding: Record<string, string> = {
  // Module list (fr.ts)
  'Centre d’Analyses et de Caractérisation': 'مركز التحاليل والتوصيف',
  'Modules du laboratoire': 'وحدات المختبر',
  'Aller au contenu': 'الانتقال إلى المحتوى',
  'Environnement de développement': 'بيئة التطوير',
  'Registre du laboratoire': 'سجل المختبر',
  'Équipements, interventions et preuves de conformité dans un même espace.':
    'المعدات والتدخلات وإثباتات المطابقة في فضاء واحد.',
  'Connexion API non configurée': 'الاتصال بالواجهة البرمجية غير مُعدّ',
  'Cette interface est un socle de développement. Elle ne contient pas de données du laboratoire.':
    'هذه الواجهة قاعدة للتطوير، ولا تحتوي على بيانات المختبر.',
  'Prochaine étape': 'الخطوة التالية',
  'Le registre équipements est connecté. Les parcours maintenance, étalonnage, stock et documents constituent les prochains incréments.':
    'سجل المعدات متصل. مسارات الصيانة والمعايرة والمخزون والوثائق هي المراحل القادمة.',
  'Le module est prêt à être développé': 'الوحدة جاهزة للتطوير',
  'Les formulaires et les données métier seront ajoutés après la connexion sécurisée à l’API.':
    'ستُضاف الاستمارات والبيانات المهنية بعد الربط الآمن بالواجهة البرمجية.',
  'CAC-UCA · Traçabilité et suivi du laboratoire':
    'CAC-UCA · تتبع المختبر ومتابعته',
  'Vue d’ensemble': 'نظرة عامة',
  'Comprendre la chaîne de preuve et ouvrir le bon module.':
    'فهم سلسلة الإثبات وفتح الوحدة المناسبة.',
  'Piloter le parc, les échéances, les stocks et les coûts.':
    'قيادة الأسطول والآجال والمخزون والتكاليف.',
  'Identifier chaque appareil et retracer sa fiche de vie.':
    'تعريف كل جهاز وتتبع سجل حياته.',
  'Planifier les interventions et documenter les opérations.':
    'تخطيط التدخلات وتوثيق العمليات.',
  'Suivre les mesures, certificats et non-conformités.':
    'متابعة القياسات والشهادات وحالات عدم المطابقة.',
  'Tracer les lots, consommables et mouvements.':
    'تتبع الدفعات والمواد الاستهلاكية والحركات.',
  'Conserver les versions et les preuves associées.':
    'حفظ النسخ والإثباتات المرتبطة بها.',
  'Retrouver les échéances et actions à traiter.':
    'العثور على الآجال والإجراءات المطلوب معالجتها.',

  // Public page (LandingPage.tsx)
  '7 modules': '7 وحدات',
  'du registre au tableau de bord': 'من السجل إلى لوحة القيادة',
  '5 rôles': '5 أدوار',
  'chacun voit uniquement ce qui le concerne': 'كلٌّ يرى ما يخصه فقط',
  'Vert · Orange · Rouge': 'أخضر · برتقالي · أحمر',
  'une seule règle d’alerte': 'قاعدة تنبيه واحدة',
  'traçabilité préparée pour l’accréditation': 'تتبع مُعدّ لأجل الاعتماد',
  'Enregistrer l’appareil': 'تسجيل الجهاز',
  'Chaque équipement reçoit un code unique CAC-PÔLE-TYPE-NNN, son pôle, sa localisation et ses responsables.':
    'يحصل كل جهاز على رمز فريد CAC-PÔLE-TYPE-NNN، وعلى قطبه وموقعه ومسؤوليه.',
  'Tracer chaque intervention': 'تتبع كل تدخل',
  'Pannes, maintenances, étalonnages et non-conformités sont saisis au moment où ils se produisent, avec leur auteur.':
    'تُسجَّل الأعطال والصيانات والمعايرات وحالات عدم المطابقة لحظة وقوعها، مع اسم من قام بها.',
  'Suivre les échéances': 'متابعة الآجال',
  'Les étalonnages à venir, les stocks bas et les pannes ouvertes remontent en vert, orange ou rouge.':
    'تظهر المعايرات القادمة والمخزون المنخفض والأعطال المفتوحة بالأخضر أو البرتقالي أو الأحمر.',
  'LabSphere, accueil': 'LabSphere، الصفحة الرئيسية',
  'Sections de la page': 'أقسام الصفحة',
  Modules: 'الوحدات',
  Rôles: 'الأدوار',
  Fonctionnement: 'طريقة العمل',
  Réessayer: 'إعادة المحاولة',
  'Centre d’Analyses et de Caractérisation · Université Cadi Ayyad':
    'مركز التحاليل والتوصيف · جامعة القاضي عياض',
  'Le suivi des équipements du laboratoire': 'تتبع معدات المختبر',
  'LabSphere réunit le registre des appareils, les maintenances, les étalonnages et les stocks du CAC. Chaque opération est datée, attribuée et consultable dans la fiche de vie de l’appareil.':
    'يجمع LabSphere سجل الأجهزة والصيانات والمعايرات ومخزون المركز. كل عملية مؤرخة ومنسوبة إلى صاحبها ويمكن الاطلاع عليها في سجل حياة الجهاز.',
  'Découvrir les modules': 'اكتشف الوحدات',
  'LabSphere en bref': 'LabSphere باختصار',
  'Tout le cycle de vie d’un appareil, au même endroit.':
    'دورة حياة الجهاز كاملة في مكان واحد.',
  'Un espace adapté à chaque rôle': 'فضاء مناسب لكل دور',
  'Après connexion, chacun ne voit que les modules de son rôle et de son pôle.':
    'بعد تسجيل الدخول، لا يرى كل مستخدم إلا وحدات دوره وقطبه.',
  'Modules accessibles au rôle {role}': 'الوحدات المتاحة لدور {role}',
  'Le même principe pour chaque appareil, du premier jour à la réforme.':
    'المبدأ نفسه لكل جهاز، من يومه الأول حتى إخراجه من الخدمة.',
  'Une étiquette QR sur chaque appareil': 'ملصق QR على كل جهاز',
  'Scannez l’étiquette d’un appareil : après connexion, sa fiche de vie s’ouvre directement.':
    'امسح ملصق الجهاز: بعد تسجيل الدخول يُفتح سجل حياته مباشرة.',
  'Accéder à mon espace': 'الدخول إلى فضائي',
  'LabSphere · Centre d’Analyses et de Caractérisation · Université Cadi Ayyad':
    'LabSphere · مركز التحاليل والتوصيف · جامعة القاضي عياض',

  // Platform health (health.ts, HealthPage.tsx)
  'Interface web': 'الواجهة الويب',
  'Passerelle API': 'بوابة الواجهة البرمجية',
  Identité: 'الهوية',
  'Base de données': 'قاعدة البيانات',
  Messagerie: 'نظام الرسائل',
  Cache: 'الذاكرة المؤقتة',
  Indisponible: 'غير متاح',
  Inconnu: 'غير معروف',
  'État des services du laboratoire. Actualisation automatique toutes les 30 secondes.':
    'حالة خدمات المختبر. تحديث تلقائي كل 30 ثانية.',
  'État des services': 'حالة الخدمات',
  'Vérification en cours…': 'جارٍ التحقق…',
  'État indisponible': 'الحالة غير متاحة',
  'Dernière vérification :': 'آخر تحقق:',
  'Aucune mesure récente. Vérifiez la connexion puis réessayez.':
    'لا يوجد قياس حديث. تحقق من الاتصال ثم أعد المحاولة.',
  'Disponibilité des douze services, sans détails internes':
    'توفر الخدمات الاثنتي عشرة، دون تفاصيل داخلية',
  Service: 'الخدمة',
  'Ces contrôles vérifient la santé des conteneurs, pas les parcours métier ni les services Azure externes. Une mesure de plus de 90 secondes est rejetée. Aucun journal, secret ou accès d’administration n’est publié ici.':
    'تتحقق هذه الفحوص من سلامة الحاويات، لا من المسارات المهنية ولا من خدمات Azure الخارجية. يُرفض كل قياس يتجاوز عمره 90 ثانية. لا يُنشر هنا أي سجل أو سر أو وصول إداري.',
};
