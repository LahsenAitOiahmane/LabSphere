/** Arabic texts of the equipment register and the life record. */
export const arEquipment: Record<string, string> = {
  // Demonstration search (EquipmentSearch.tsx)
  'Spectromètre Raman': 'مطياف رامان',
  Raman: 'رامان',
  Chromatographe: 'جهاز الكروماتوغرافيا',
  'Microscope électronique': 'مجهر إلكتروني',
  Microscope: 'مجهر',
  'Chromatographe secondaire': 'جهاز كروماتوغرافيا ثانوي',
  'Recherche des équipements': 'البحث عن المعدات',
  'La recherche sur les données du laboratoire attend l’API équipements. Vous pouvez explorer les filtres avec quatre exemples fictifs.':
    'البحث في بيانات المختبر ينتظر الواجهة البرمجية للمعدات. يمكنك تجربة عوامل التصفية بأربعة أمثلة وهمية.',
  'Activer la démonstration — données fictives':
    'تفعيل العرض التجريبي — بيانات وهمية',
  'Démonstration uniquement : aucun résultat ne provient du laboratoire et aucune donnée n’est enregistrée.':
    'عرض تجريبي فقط: لا تأتي أي نتيجة من المختبر ولا تُحفظ أي بيانات.',
  'Filtres des équipements': 'عوامل تصفية المعدات',
  'Rechercher par nom ou code': 'البحث بالاسم أو الرمز',
  'Pôle inconnu :': 'قطب غير معروف:',
  'Tous les types': 'جميع الأنواع',
  'Type inconnu :': 'نوع غير معروف:',
  'Tous les états': 'جميع الحالات',
  'État inconnu :': 'حالة غير معروفة:',
  '{total} résultat(s) de démonstration — page {page} sur {pages}':
    '{total} نتيجة تجريبية — الصفحة {page} من {pages}',
  'Pagination des équipements': 'ترقيم صفحات المعدات',
  'Résultats par page': 'النتائج في كل صفحة',
  'Page précédente': 'الصفحة السابقة',
  'Page suivante': 'الصفحة التالية',
  'Aucun équipement ne correspond. Modifiez ou réinitialisez les filtres.':
    'لا يوجد جهاز مطابق. عدّل عوامل التصفية أو أعد تعيينها.',
  'Résultats des équipements': 'نتائج المعدات',
  'Équipements fictifs de démonstration': 'معدات وهمية للعرض التجريبي',
  Nom: 'الاسم',

  // Register (EquipmentWorkspace.tsx)
  Réformé: 'خارج الخدمة نهائيًا',
  Fabricant: 'الصانع',
  Modèle: 'الطراز',
  'Numéro de série': 'الرقم التسلسلي',
  Localisation: 'الموقع',
  Fournisseur: 'المورّد',
  'Responsable scientifique': 'المسؤول العلمي',
  'Responsable technique': 'المسؤول التقني',
  'Date d’acquisition': 'تاريخ الاقتناء',
  'Date de mise en service': 'تاريخ التشغيل',
  'Fin de garantie': 'نهاية الضمان',
  'Connexion indisponible. Réessayez dans quelques instants puis rechargez la page.':
    'تسجيل الدخول غير متاح. أعد المحاولة بعد لحظات ثم أعد تحميل الصفحة.',
  'Impossible de démarrer la connexion.': 'تعذر بدء تسجيل الدخول.',
  'Registre connecté': 'السجل متصل',
  'Vérification de la connexion…': 'جارٍ التحقق من الاتصال…',
  'Connectez-vous pour consulter le registre. Vous ne verrez que les équipements de votre pôle et de votre rôle.':
    'سجّل الدخول للاطلاع على السجل. لن ترى إلا معدات قطبك ودورك.',
  'Se connecter': 'تسجيل الدخول',
  'Voir uniquement les exemples fictifs': 'عرض الأمثلة الوهمية فقط',
  'Chargement impossible.': 'تعذر التحميل.',
  'Équipement archivé.': 'تمت أرشفة الجهاز.',
  'Vue du registre': 'عرض السجل',
  'Équipements filtrés': 'المعدات المصفّاة',
  'Pôles accessibles': 'الأقطاب المتاحة',
  'Votre accès au registre': 'صلاحية وصولك إلى السجل',
  Direction: 'الإدارة',
  'Responsable de pôle': 'مسؤول القطب',
  'Lecture seule': 'قراءة فقط',
  'Nom ou code': 'الاسم أو الرمز',
  'Tous les pôles autorisés': 'جميع الأقطاب المسموح بها',
  '(non disponible)': '(غير متاح)',
  '(inconnu)': '(غير معروف)',
  'Archives uniquement': 'الأرشيف فقط',
  'Créer un équipement': 'إنشاء جهاز',
  'Chargement des équipements…': 'جارٍ تحميل المعدات…',
  '{total} équipement(s) — page {page}': '{total} جهاز — الصفحة {page}',
  'Équipements accessibles à votre compte': 'المعدات المتاحة لحسابك',
  Actions: 'الإجراءات',
  Archiver: 'أرشفة',
  'Aucun équipement pour ces filtres.': 'لا توجد معدات لعوامل التصفية هذه.',
  Précédent: 'السابق',
  Suivant: 'التالي',
  'Fiche enregistrée dans PostgreSQL.': 'تم حفظ البطاقة في PostgreSQL.',
  'Fiche {code}': 'بطاقة {code}',
  'Nouvel équipement': 'جهاز جديد',
  'Informations de l’équipement': 'معلومات الجهاز',
  'Pôle de la fiche': 'قطب البطاقة',
  'Choisir un pôle': 'اختر قطبًا',
  'Type de la fiche': 'نوع البطاقة',
  'Choisir un type': 'اختر نوعًا',
  'État de la fiche': 'حالة البطاقة',
  'Prix d’achat (vide si masqué)': 'سعر الشراء (فارغ إذا كان مخفيًا)',
  'Le code, le pôle et le type restent fixes après création. Pour réformer : passer d’abord par « Hors service ».':
    'يبقى الرمز والقطب والنوع ثابتة بعد الإنشاء. لإخراج الجهاز من الخدمة نهائيًا: مرّ أولًا بحالة « معطّل ».',
  Enregistrer: 'حفظ',
  'Fermer la fiche': 'إغلاق البطاقة',
  'Administrer les pôles et types (Direction)':
    'إدارة الأقطاب والأنواع (الإدارة)',
  'Référentiel créé.': 'تم إنشاء المرجع.',
  Catalogue: 'الكتالوج',
  Pôles: 'الأقطاب',
  Types: 'الأنواع',
  'Code du référentiel': 'رمز المرجع',
  'Nom du référentiel': 'اسم المرجع',
  'Ajouter au référentiel': 'إضافة إلى المرجع',

  // Life record model (lifeRecord.ts)
  'Vie de l’appareil': 'حياة الجهاز',
  Déclarée: 'مُصرَّح بها',
  'Prise en charge': 'قيد التكفل',
  'En cours': 'قيد الإنجاز',
  Résolue: 'تمت المعالجة',
  Validée: 'مصادق عليها',
  Annulée: 'ملغاة',
  'Acquisition de l’appareil': 'اقتناء الجهاز',
  Acquisition: 'الاقتناء',
  'Fournisseur : {supplier}': 'المورّد: {supplier}',
  'Mise en service': 'التشغيل',
  'Localisation : {location}': 'الموقع: {location}',
  'Responsable technique : {technicalOwner}':
    'المسؤول التقني: {technicalOwner}',
  'Panne déclarée': 'عطل مُصرَّح به',
  'Maintenance préventive': 'صيانة وقائية',
  'Action : {actionTaken}': 'الإجراء: {actionTaken}',
  'Réalisée par': 'أنجزها',
  'Coût : {format} MAD': 'التكلفة: {format} درهم',
  'Indisponibilité : {format} h': 'مدة التوقف: {format} س',
  'Remise en service': 'إعادة التشغيل',
  'Fin de l’intervention {code}.': 'انتهاء التدخل {code}.',
  'Remis en service': 'أُعيد إلى الخدمة',
  'Validée par': 'صادق عليها',
  'Étalonnage — {calibrationType}': 'معايرة — {calibrationType}',
  Décision: 'القرار',
  'Prochaine échéance : {day}': 'الأجل القادم: {day}',
  'Certificat n° {certificateDocumentId}':
    'الشهادة رقم {certificateDocumentId}',
  'Non-conformité ouverte': 'عدم مطابقة مفتوحة',
  'Gravité {level}': 'الخطورة: {level}',
  'Cause : {cause}': 'السبب: {cause}',
  'Non-conformité clôturée': 'عدم مطابقة مغلقة',

  // Demonstration life record (lifeRecordDemo.ts)
  'Refroidisseur externe du diffractomètre DRX':
    'المبرّد الخارجي لجهاز حيود الأشعة السينية DRX',
  'Fabricant démo': 'صانع تجريبي',
  'Chiller 2000': 'Chiller 2000',
  'Laboratoire DRX': 'مختبر DRX',
  'Fournisseur démo': 'مورّد تجريبي',
  'Responsable scientifique démo': 'مسؤول علمي تجريبي',
  'Technicien démo': 'تقني تجريبي',
  'Changement d’eau du refroidisseur.': 'تغيير ماء المبرّد.',
  'Responsable de pôle démo': 'مسؤول قطب تجريبي',
  'Vidange, rinçage et remplissage ; contrôle RAS.':
    'تفريغ وشطف وإعادة ملء؛ المراقبة دون ملاحظات.',
  'Nettoyage du réservoir d’eau et changement d’eau du refroidisseur.':
    'تنظيف خزان الماء وتغيير ماء المبرّد.',
  'Alarme de débit : la pompe de circulation ne démarre plus.':
    'إنذار التدفق: مضخة الدوران لم تعد تشتغل.',
  'Remplacement de la pompe de circulation et purge du circuit.':
    'استبدال مضخة الدوران وتنفيس الدائرة.',
  'Fuite au raccord de sortie vers le diffractomètre.':
    'تسرب عند وصلة الخروج نحو جهاز الحيود.',
  'Remplacement du raccord et du joint ; test de pression.':
    'استبدال الوصلة والحشوة؛ اختبار الضغط.',
  'Vérification de température': 'التحقق من الحرارة',
  'Cellule Qualité démo': 'خلية الجودة التجريبية',
  'Écart de +1,4 °C sur la consigne à 18 °C (tolérance ± 1 °C).':
    'انحراف قدره +1,4 °C عن القيمة المحددة 18 °C (التفاوت ± 1 °C).',
  'Vérification après réglage de la sonde : écart de +0,3 °C.':
    'التحقق بعد ضبط المسبار: انحراف قدره +0,3 °C.',
  'Température de consigne hors tolérance lors de la vérification annuelle.':
    'حرارة الضبط خارج التفاوت المسموح به أثناء التحقق السنوي.',
  'Dérive de la sonde de température.': 'انجراف مسبار الحرارة.',
  'Aucune analyse DRX réalisée pendant l’écart.':
    'لم يُنجز أي تحليل DRX خلال فترة الانحراف.',

  // Life record page (LifeRecordPage.tsx)
  'non-conformités': 'حالات عدم المطابقة',
  'Vert · à jour': 'أخضر · محيّن',
  'Orange · sous 30 jours': 'برتقالي · خلال 30 يومًا',
  'Rouge · dépassé': 'أحمر · متجاوز',
  'Aucune échéance connue': 'لا يوجد أجل معروف',
  'Retour au registre': 'العودة إلى السجل',
  'Chargement de la fiche de vie…': 'جارٍ تحميل سجل حياة الجهاز…',
  'Fiche de vie indisponible': 'سجل حياة الجهاز غير متاح',
  'FICHE DE VIE · {code}': 'سجل حياة الجهاز · {code}',
  'Chronologie complète de l’appareil : mise en service, pannes, maintenances, étalonnages et non-conformités.':
    'التسلسل الزمني الكامل للجهاز: التشغيل، الأعطال، الصيانات، المعايرات وحالات عدم المطابقة.',
  'Exemple fictif · aucune API appelée':
    'مثال وهمي · دون استدعاء أي واجهة برمجية',
  'Imprimer la fiche': 'طباعة السجل',
  'Imprimer l’étiquette QR': 'طباعة ملصق QR',
  'Cet appareil et son historique sont inventés pour la démonstration ; ils reprennent la structure de la fiche de vie papier du CAC. Connectez-vous et ouvrez un équipement du registre pour lire les données réelles.':
    'هذا الجهاز وتاريخه مختلقان لأجل العرض؛ وهما يتبعان بنية سجل الحياة الورقي للمركز. سجّل الدخول وافتح جهازًا من السجل لقراءة البيانات الحقيقية.',
  'Historique incomplet : les données {sources} ne sont pas accessibles avec votre compte ou le service ne répond pas.':
    'التاريخ غير مكتمل: بيانات {sources} غير متاحة لحسابك أو أن الخدمة لا تستجيب.',
  'Seuls les 100 enregistrements les plus récents de chaque module sont affichés.':
    'لا تُعرض إلا أحدث 100 تسجيل من كل وحدة.',
  'Situation actuelle': 'الوضعية الحالية',
  'État actuel': 'الحالة الحالية',
  Cause: 'السبب',
  'Intervention {code} ouverte': 'التدخل {code} مفتوح',
  '{formatNumber} non-conformité(s) ouverte(s)':
    '{formatNumber} حالة عدم مطابقة مفتوحة',
  'Aucune intervention ni non-conformité ouverte':
    'لا يوجد تدخل ولا عدم مطابقة مفتوح',
  'Prochaine échéance d’étalonnage': 'أجل المعايرة القادم',
  'Non planifiée': 'غير مبرمجة',
  Interventions: 'التدخلات',
  'dont {count} corrective(s)': 'منها {count} تصحيحية',
  'Coût cumulé': 'التكلفة المتراكمة',
  'Somme des interventions chiffrées': 'مجموع التدخلات المقدّرة التكلفة',
  Indisponibilité: 'مدة التوقف',
  'MTTR non mesurable': 'MTTR غير قابل للقياس',
  'MTTR {mttr} h · MTBF —': 'MTTR {mttr} س · MTBF —',
  'MTTR {mttr} h · MTBF {mtbf} j': 'MTTR {mttr} س · MTBF {mtbf} ي',
  'Dernier étalonnage': 'آخر معايرة',
  'Aucun étalonnage enregistré': 'لا توجد معايرة مسجلة',
  Chronologie: 'التسلسل الزمني',
  '{count} événement(s) · du plus récent au plus ancien':
    '{count} حدث · من الأحدث إلى الأقدم',
  '{count} événement(s) · du plus ancien au plus récent':
    '{count} حدث · من الأقدم إلى الأحدث',
  'Plus récent d’abord': 'الأحدث أولًا',
  'Filtrer la chronologie': 'تصفية التسلسل الزمني',
  Tout: 'الكل',
  'Aucun événement à afficher': 'لا يوجد حدث لعرضه',
  'Aucune date de mise en service, intervention ni étalonnage n’est encore enregistré pour cet appareil.':
    'لم يُسجَّل بعد لهذا الجهاز أي تاريخ تشغيل أو تدخل أو معايرة.',
  'Aucun événement de ce type pour cet appareil. Choisissez « Tout » pour revoir la chronologie complète.':
    'لا يوجد حدث من هذا النوع لهذا الجهاز. اختر « الكل » لعرض التسلسل الزمني كاملًا.',
  'Identité de l’appareil': 'هوية الجهاز',
  'Étiquette QR': 'ملصق QR',
  'QR code vers la fiche de vie {code}': 'رمز QR نحو سجل حياة الجهاز {code}',
  'LabSphere · CAC-UCA': 'LabSphere · CAC-UCA',
  'Scanner pour ouvrir la fiche de vie': 'امسح لفتح سجل حياة الجهاز',
  'Copier le lien': 'نسخ الرابط',
  'Ce QR pointe vers votre poste ({host}). Générez l’étiquette à coller depuis la plateforme déployée.':
    'يشير رمز QR هذا إلى حاسوبك ({host}). أنشئ الملصق المراد لصقه من المنصة المنشورة.',
  'La fiche reste protégée : après le scan, une connexion LabSphere est demandée.':
    'يبقى السجل محميًا: بعد المسح يُطلب تسجيل الدخول إلى LabSphere.',
};
