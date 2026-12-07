/** Arabic texts of the dashboard, its CSV export, documents and alerts. */
export const arDashboard: Record<string, string> = {
  // Priorities computed from the API (dashboardApi.ts)
  'Étalonnage dépassé de {days} jour(s) — {parameter}':
    'معايرة متجاوزة بـ {days} يوم — {parameter}',
  'Étalonnage à échéance dans {days} jour(s) — {parameter}':
    'معايرة يحل أجلها خلال {days} يوم — {parameter}',
  'Plan {calibrationType}, périodicité {periodicityDays} jours.':
    'خطة {calibrationType}، الدورية {periodicityDays} يومًا.',
  'Panne ouverte — {equipmentCode}': 'عطل مفتوح — {equipmentCode}',
  'Stock sous le seuil — {name}': 'مخزون تحت الحد — {name}',
  '{currentStock} {unit} en stock pour un minimum de {minimumStock} {unit2}.':
    '{currentStock} {unit} في المخزون مقابل حد أدنى قدره {minimumStock} {unit2}.',
  'Lot proche de la péremption — {lotNumber}':
    'دفعة قريبة من انتهاء الصلاحية — {lotNumber}',
  '{available} unité(s) disponible(s) ; à consommer en priorité (FEFO).':
    '{available} وحدة متوفرة؛ تُصرف بالأولوية (FEFO).',

  // Demonstration data and CSV (dashboardData.ts)
  Spectroscopie: 'التحليل الطيفي',
  'Étalonnage dépassé — spectromètre RMN 300 MHz':
    'معايرة متجاوزة — مطياف الرنين المغناطيسي النووي 300 ميغاهرتز',
  'Le contrôle annuel est dépassé de 6 jours ; les analyses restent suspendues.':
    'تجاوزت المراقبة السنوية أجلها بـ 6 أيام؛ تبقى التحاليل معلّقة.',
  Chimie: 'الكيمياء',
  'Panne ouverte depuis 9 jours — HPLC': 'عطل مفتوح منذ 9 أيام — HPLC',
  'Intervention corrective en attente d’une pompe ; aucun appareil de repli.':
    'تدخل تصحيحي في انتظار مضخة؛ لا يوجد جهاز بديل.',
  'Trois consommables sous le seuil minimal':
    'ثلاث مواد استهلاكية تحت الحد الأدنى',
  'Acétonitrile, colonnes C18 et filtres seringue à réapprovisionner.':
    'يجب إعادة التزود بالأسيتونتريل وأعمدة C18 ومرشحات الحقن.',
  'Stock Chimie': 'مخزون الكيمياء',
  'Étalonnage à échéance dans 6 jours — balance analytique':
    'معايرة يحل أجلها خلال 6 أيام — الميزان التحليلي',
  'Prestataire à confirmer avant le 17 novembre 2026.':
    'يجب تأكيد مقدّم الخدمة قبل 17 نونبر 2026.',
  Microscopie: 'المجهرية',
  'Maintenance préventive planifiée — MEB':
    'صيانة وقائية مبرمجة — المجهر الإلكتروني الماسح',
  'Changement de filament prévu ; réserver une demi-journée d’arrêt.':
    'تغيير الفتيل مبرمج؛ يجب حجز نصف يوم من التوقف.',
  Matériaux: 'المواد',
  'Lot proche de la péremption — résine d’enrobage':
    'دفعة قريبة من انتهاء الصلاحية — راتنج التغليف',
  'Un lot expire dans 21 jours ; consommer en priorité (FEFO).':
    'تنتهي صلاحية دفعة خلال 21 يومًا؛ تُصرف بالأولوية (FEFO).',
  'Stock Matériaux': 'مخزون المواد',
  Vert: 'أخضر',
  Orange: 'برتقالي',
  Rouge: 'أحمر',
  'Non évaluable': 'غير قابل للتقييم',
  'LabSphere — tableau de bord': 'LabSphere — لوحة القيادة',
  'Exporté le': 'تاريخ التصدير',
  Période: 'الفترة',
  Périmètre: 'النطاق',
  'Pôle {scope}': 'القطب {scope}',
  'Tous les pôles': 'جميع الأقطاب',
  Source: 'المصدر',
  'Jeu de démonstration fictif': 'مجموعة بيانات تجريبية وهمية',
  'Données en direct (API LabSphere)':
    'بيانات مباشرة (واجهة LabSphere البرمجية)',
  Indicateur: 'المؤشر',
  Valeur: 'القيمة',
  Détail: 'التفاصيل',
  Feu: 'الإشارة',
  'Disponibilité du parc (%)': 'توفر الأسطول (%)',
  '{functional} fonctionnel(s) sur {total}': '{functional} يعمل من أصل {total}',
  'Étalonnages à échéance': 'معايرات حل أجلها',
  '{overdue} dépassé(s), {dueSoon} sous 30 jours':
    '{overdue} متجاوز، {dueSoon} خلال 30 يومًا',
  'Stocks sous le seuil': 'مخزون تحت الحد',
  '{expiringSoon} lot(s) proche(s) de la péremption':
    '{expiringSoon} دفعة قريبة من انتهاء الصلاحية',
  'Coût de maintenance (MAD)': 'تكلفة الصيانة (درهم)',
  'Aucun budget défini': 'لا توجد ميزانية محددة',
  'Budget {budget} MAD': 'الميزانية {budget} درهم',
  Mois: 'الشهر',
  Préventives: 'وقائية',
  Correctives: 'تصحيحية',
  'Coût (MAD)': 'التكلفة (درهم)',
  Priorité: 'الأولوية',
  'Tous pôles': 'كل الأقطاب',

  // Dashboard page (DashboardPage.tsx)
  'Vert · conforme': 'أخضر · مطابق',
  'Orange · à surveiller': 'برتقالي · للمراقبة',
  'Rouge · action requise': 'أحمر · إجراء مطلوب',
  Stocks: 'المخزون',
  'Coût de maintenance': 'تكلفة الصيانة',
  'Affichage — {title}': 'طريقة العرض — {title}',
  Graphique: 'رسم بياني',
  Tableau: 'جدول',
  équipements: 'المعدات',
  maintenance: 'الصيانة',
  étalonnages: 'المعايرات',
  stocks: 'المخزون',
  'PILOTAGE · DIRECTION ET QUALITÉ': 'القيادة · الإدارة والجودة',
  'Tableau de bord': 'لوحة القيادة',
  'Disponibilité du parc, échéances d’étalonnage, stocks et coûts de maintenance : les écarts d’abord, le détail ensuite.':
    'توفر الأسطول، آجال المعايرة، المخزون وتكاليف الصيانة: الانحرافات أولًا، ثم التفاصيل.',
  'Jeu de démonstration · aucune API appelée':
    'مجموعة تجريبية · دون استدعاء أي واجهة برمجية',
  'Aucune donnée réelle affichée': 'لا تُعرض أي بيانات حقيقية',
  'Données en direct · API LabSphere':
    'بيانات مباشرة · واجهة LabSphere البرمجية',
  'Réservé aux rôles Directeur et Qualité': 'مخصص لدوري المدير والجودة',
  'Ces indicateurs proviennent d’un jeu fictif figé au 11 novembre 2026 et ne constituent pas des KPI du laboratoire. Connectez-vous sans le mode démonstration pour lire les données réelles.':
    'هذه المؤشرات مأخوذة من مجموعة وهمية مجمّدة في 11 نونبر 2026 وليست مؤشرات أداء المختبر. سجّل الدخول دون وضع العرض التجريبي لقراءة البيانات الحقيقية.',
  'Tableau de bord réservé à la Direction et à la Qualité':
    'لوحة القيادة مخصصة للإدارة والجودة',
  'Votre compte ne possède pas le rôle Directeur ou Qualité. Les modules de votre pôle restent accessibles depuis le menu.':
    'لا يملك حسابك دور المدير أو الجودة. تبقى وحدات قطبك متاحة من القائمة.',
  'Calcul des indicateurs…': 'جارٍ حساب المؤشرات…',
  'Indicateurs indisponibles': 'المؤشرات غير متاحة',
  'pôle {poleName}': 'قطب {poleName}',
  'tous les pôles': 'جميع الأقطاب',
  'Indicateurs partiels : les données {sources} ne sont pas accessibles (service arrêté ou droit manquant). Les valeurs correspondantes restent à zéro.':
    'مؤشرات جزئية: بيانات {sources} غير متاحة (خدمة متوقفة أو صلاحية ناقصة). تبقى القيم المقابلة في الصفر.',
  'Calcul limité aux 100 enregistrements les plus récents de chaque module, en attendant une API d’agrégation.':
    'الحساب محصور في أحدث 100 تسجيل من كل وحدة، في انتظار واجهة برمجية للتجميع.',
  'Période analysée': 'الفترة المحللة',
  '{value} mois': '{value} أشهر',
  'Exporter (CSV)': 'تصدير (CSV)',
  '{period} derniers mois · {scope}': 'آخر {period} أشهر · {scope}',
  'Indicateurs clés': 'المؤشرات الرئيسية',
  'Disponibilité du parc': 'توفر الأسطول',
  'Aucun appareil actif dans ce périmètre': 'لا يوجد جهاز نشط في هذا النطاق',
  '{functional} appareils fonctionnels sur {total}':
    '{functional} جهاز يعمل من أصل {total}',
  Équipements: 'المعدات',
  '{overdue} dépassé(s) · {dueSoon} sous 30 jours · {rate}':
    '{overdue} متجاوز · {dueSoon} خلال 30 يومًا · {rate}',
  'aucune décision de conformité': 'لا يوجد قرار مطابقة',
  '{rate} % conformes': '{rate} % مطابقة',
  '{count} lot(s) proche(s) de la péremption · tous pôles':
    '{count} دفعة قريبة من انتهاء الصلاحية · كل الأقطاب',
  '{count} lot(s) proche(s) de la péremption':
    '{count} دفعة قريبة من انتهاء الصلاحية',
  'Aucun budget défini dans LabSphere': 'لا توجد ميزانية محددة في LabSphere',
  '{ratio} % du budget de {budget} MAD sur la période':
    '{ratio} % من ميزانية {budget} درهم خلال الفترة',
  'Interventions par mois': 'التدخلات حسب الشهر',
  'Préventives et correctives · {scope}': 'وقائية وتصحيحية · {scope}',
  'Aucune intervention enregistrée sur {period} mois.':
    'لم يُسجَّل أي تدخل خلال {period} أشهر.',
  'Sur {period} mois : {preventive} préventives et {corrective} correctives.{peak}':
    'خلال {period} أشهر: {preventive} وقائية و{corrective} تصحيحية.{peak}',
  ' Pic correctif en {month} ({count}).':
    ' ذروة التدخلات التصحيحية في {month} ({count}).',
  'Interventions par mois, {scope}': 'التدخلات حسب الشهر، {scope}',
  'Correctives stables par rapport à la période précédente':
    'التدخلات التصحيحية مستقرة مقارنة بالفترة السابقة',
  '{sign}{count} corrective(s) par rapport à la période précédente':
    '{sign}{count} تصحيحية مقارنة بالفترة السابقة',
  'État du parc': 'حالة الأسطول',
  '{formatNumber} appareils · {scope}': '{formatNumber} جهاز · {scope}',
  'Répartition du parc par état': 'توزيع الأسطول حسب الحالة',
  Fonctionnel: 'يعمل',
  'En maintenance': 'قيد الصيانة',
  'Hors service': 'معطّل',
  'Coût de maintenance mensuel': 'تكلفة الصيانة الشهرية',
  'En dirhams · {scope}': 'بالدرهم · {scope}',
  'Aucun budget n’est encore défini dans LabSphere : le coût est affiché sans seuil.':
    'لم تُحدَّد أي ميزانية بعد في LabSphere: تُعرض التكلفة دون حد.',
  'Aucun mois au-dessus du budget mensuel de {formatNumber} MAD.':
    'لا يوجد شهر تجاوز الميزانية الشهرية البالغة {formatNumber} درهم.',
  '{formatNumber} mois sur {period} au-dessus du budget mensuel de {formatNumber2} MAD.':
    '{formatNumber} من أصل {period} أشهر فوق الميزانية الشهرية البالغة {formatNumber2} درهم.',
  'Budget (MAD)': 'الميزانية (درهم)',
  'Coût de maintenance mensuel, {scope}': 'تكلفة الصيانة الشهرية، {scope}',
  'Budget {formatNumber} MAD': 'الميزانية {formatNumber} درهم',
  'Conformité des étalonnages': 'مطابقة المعايرات',
  'Part des étalonnages conformes par pôle':
    'نسبة المعايرات المطابقة حسب القطب',
  'Objectif qualité : 100 % des appareils sous étalonnage valide.':
    'هدف الجودة: 100 % من الأجهزة بمعايرة سارية.',
  'Aucun pôle accessible': 'لا يوجد قطب متاح',
  'Aucun pôle n’est défini ou visible avec votre compte.':
    'لا يوجد أي قطب محدد أو مرئي بحسابك.',
  'Conformité des étalonnages par pôle': 'مطابقة المعايرات حسب القطب',
  'Aucun étalonnage décidé': 'لا توجد معايرة مقررة',
  'À traiter en priorité': 'للمعالجة بالأولوية',
  '{count} écart(s) ouvert(s) · {scope}': '{count} انحراف مفتوح · {scope}',
  'Aucun écart ouvert': 'لا يوجد انحراف مفتوح',
  'Aucune panne ouverte, échéance d’étalonnage proche ni alerte de stock pour ce périmètre.':
    'لا يوجد عطل مفتوح ولا أجل معايرة قريب ولا تنبيه مخزون في هذا النطاق.',
  'Pôle {entryPole}': 'القطب {entryPole}',
  'échéance {date}': 'الأجل {date}',

  // Documents and alerts mock-ups (DocumentsPage.tsx, mocks.ts)
  Procédure: 'مسطرة',
  'Fiche de sécurité': 'بطاقة السلامة',
  Rapport: 'تقرير',
  'En revue': 'قيد المراجعة',
  Archivé: 'مؤرشف',
  Stock: 'المخزون',
  Qualité: 'الجودة',
  'À traiter': 'للمعالجة',
  Information: 'معلومة',
  'MODULE · DOCUMENTS': 'وحدة · الوثائق',
  Documents: 'الوثائق',
  'Conserver les versions, certificats et preuves associées aux équipements.':
    'حفظ النسخ والشهادات والإثباتات المرتبطة بالمعدات.',
  'Maquette en attente de contrat': 'نموذج في انتظار العقد',
  'Le service Documents n’expose encore que ses classes de démarrage, sans contrat OpenAPI. Les quatre fiches ci-dessous sont des exemples fictifs et ne doivent pas être utilisées comme preuve.':
    'لا تعرض خدمة الوثائق بعد إلا أصناف الإقلاع، دون عقد OpenAPI. البطاقات الأربع أدناه أمثلة وهمية ولا يجوز استعمالها كإثبات.',
  'Documents fictifs': 'وثائق وهمية',
  'Jeu de démonstration local': 'مجموعة تجريبية محلية',
  Validés: 'مصادق عليها',
  'Exemples de statut': 'أمثلة على الحالات',
  'Circuit de validation à définir': 'مسار المصادقة قيد التحديد',
  Recherche: 'البحث',
  'Nom, équipement ou propriétaire': 'الاسم أو الجهاز أو المالك',
  Catégorie: 'الفئة',
  'Toutes les catégories': 'جميع الفئات',
  'Aucun document fictif pour ces filtres':
    'لا توجد وثيقة وهمية لعوامل التصفية هذه',
  'La maquette ne contient que quatre exemples. Réinitialisez la recherche pour les retrouver.':
    'لا يحتوي النموذج إلا على أربعة أمثلة. أعد تعيين البحث لاستعادتها.',
  'Réinitialiser les filtres': 'إعادة تعيين عوامل التصفية',
  'Documents fictifs de démonstration': 'وثائق وهمية للعرض التجريبي',
  Document: 'الوثيقة',
  Propriétaire: 'المالك',
  'Mis à jour': 'آخر تحديث',
  'Ce qui manque pour brancher le module': 'ما ينقص لربط الوحدة',
  'Un contrat OpenAPI pour lister, versionner, téléverser et signer les documents. Dès sa publication, le fichier {mocks} sera remplacé par un adaptateur {adapter} passant par la même gateway authentifiée.':
    'عقد OpenAPI لعرض الوثائق وإدارة نسخها ورفعها وتوقيعها. بمجرد نشره، سيُستبدل الملف {mocks} بمحوّل {adapter} يمر عبر البوابة الموثّقة نفسها.',
  'MODULE · ALERTES': 'وحدة · التنبيهات',
  Alertes: 'التنبيهات',
  'Retrouver les échéances, ruptures et actions à traiter en un seul flux.':
    'العثور على الآجال ونفاد المخزون والإجراءات المطلوبة في تدفق واحد.',
  'Aucune notification réelle': 'لا يوجد إشعار حقيقي',
  'Le service de notifications n’a pas encore de contrat OpenAPI. Les alertes ci-dessous sont fictives ; le bouton « marquer comme lu » ne modifie que l’état local de la maquette.':
    'ليس لخدمة الإشعارات عقد OpenAPI بعد. التنبيهات أدناه وهمية؛ وزر « وسم كمقروء » لا يغيّر إلا الحالة المحلية للنموذج.',
  'Alertes fictives': 'تنبيهات وهمية',
  'Non lues': 'غير مقروءة',
  'État local uniquement': 'حالة محلية فقط',
  Critiques: 'حرجة',
  'Exemples de priorité': 'أمثلة على الأولوية',
  'Toutes les gravités': 'جميع درجات الخطورة',
  'Non lues uniquement': 'غير المقروءة فقط',
  'Aucune alerte fictive pour ces filtres':
    'لا يوجد تنبيه وهمي لعوامل التصفية هذه',
  'La maquette ne contient que quatre exemples. Réinitialisez les filtres pour les retrouver.':
    'لا يحتوي النموذج إلا على أربعة أمثلة. أعد تعيين عوامل التصفية لاستعادتها.',
  'Échéance fictive :': 'أجل وهمي:',
  'Marquer non lue': 'وسم كغير مقروء',
  'Marquer comme lue': 'وسم كمقروء',
  'Un contrat OpenAPI pour les notifications, leurs règles de lecture et les préférences par rôle. En attendant, aucune cloche de l’en-tête ne prétend refléter un état serveur.':
    'عقد OpenAPI للإشعارات وقواعد قراءتها وتفضيلات كل دور. وإلى حين ذلك، لا يدّعي أي جرس في الترويسة أنه يعكس حالة الخادم.',
  'Certificat d’étalonnage — spectromètre Raman': 'شهادة معايرة — مطياف رامان',
  'Cellule Qualité': 'خلية الجودة',
  'Procédure de maintenance préventive — centrifugeuse':
    'مسطرة الصيانة الوقائية — جهاز الطرد المركزي',
  'Atelier technique': 'الورشة التقنية',
  'Fiche de sécurité — acétonitrile': 'بطاقة السلامة — الأسيتونتريل',
  'Responsable HSE': 'مسؤول الصحة والسلامة والبيئة',
  'Rapport d’essai inter-laboratoires 2026':
    'تقرير اختبار ما بين المختبرات 2026',
  'Direction scientifique': 'الإدارة العلمية',
  'Étalonnage à échéance dans 7 jours': 'معايرة يحل أجلها خلال 7 أيام',
  'Le plan de contrôle du spectromètre Raman arrive à échéance le 17 novembre 2026.':
    'يحل أجل خطة مراقبة مطياف رامان في 17 نونبر 2026.',
  'Stock sous le minimum': 'مخزون تحت الحد الأدنى',
  'Trois consommables sont sous leur seuil de réapprovisionnement dans le pôle Chimie.':
    'ثلاث مواد استهلاكية تحت حد إعادة التزود في قطب الكيمياء.',
  'Intervention validée': 'تدخل مصادق عليه',
  'L’intervention corrective de la centrifugeuse a été validée par la responsable de pôle.':
    'صادقت مسؤولة القطب على التدخل التصحيحي لجهاز الطرد المركزي.',
  'Action corrective en retard': 'إجراء تصحيحي متأخر',
  'Une action du plan CAPA 2026-014 dépasse sa date d’échéance de deux jours.':
    'تجاوز إجراء من خطة CAPA 2026-014 أجله بيومين.',
};
