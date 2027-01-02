/* BPO — traductions des cheminées, feux, camping et barbecues (bpo-cheminee.js, bpo-pleinair.js). Ordre : en es it de pt hu zh ja hi ru uk ar. Ne remplace jamais une traduction existante. */
(function () {
'use strict';
const TR = `
Marbre mouluré|Moulded marble|Mármol moldurado|Marmo modanato|Marmor profiliert|Mármore moldurado|Profilozott márvány|线脚大理石|モールディング大理石|मोल्डिंग संगमरमर|Мрамор с лепниной|Мармур з ліпниною|رخام مزخرف
Marbre galbé|Curved marble|Mármol curvado|Marmo sagomato|Marmor geschwungen|Mármore curvo|Ívelt márvány|曲线大理石|曲線大理石|घुमावदार संगमरमर|Изогнутый мрамор|Вигнутий мармур|رخام منحني
Haussmannienne à trumeau|Parisian with mirror|Parisina con espejo|Parigina con specchiera|Pariser Kamin mit Spiegel|Parisiense com espelho|Párizsi, tükörrel|巴黎式带镜|パリ風・鏡付き|पेरिसियन, दर्पण सहित|Парижский с зеркалом|Паризький із дзеркалом|باريسية مع مرآة
Pierre et poutre|Stone and beam|Piedra y viga|Pietra e trave|Stein und Balken|Pedra e viga|Kő és gerenda|石材与木梁|石と梁|पत्थर और शहतीर|Камень и балка|Камінь і балка|حجر وعارضة
Brique et arc|Brick and arch|Ladrillo y arco|Mattoni e arco|Ziegel und Bogen|Tijolo e arco|Tégla és boltív|砖砌拱形|レンガとアーチ|ईंट और मेहराब|Кирпич и арка|Цегла й арка|طوب وقوس
Contemporaine épurée|Minimal contemporary|Contemporánea depurada|Contemporanea essenziale|Modern reduziert|Contemporânea minimalista|Letisztult kortárs|极简现代|ミニマルモダン|सरल समकालीन|Современный минимализм|Сучасний мінімалізм|معاصرة بسيطة
Foyer horizontal|Linear fireplace|Hogar horizontal|Focolare orizzontale|Panoramakamin|Lareira horizontal|Vízszintes tűztér|横向壁炉|横長暖炉|क्षैतिज अग्निकुंड|Горизонтальная топка|Горизонтальна топка|موقد أفقي
Insert et bûcher|Insert and log store|Casete y leñero|Inserto e legnaia|Einsatz mit Holzfach|Recuperador e lenheiro|Betét és fatároló|嵌入炉与柴架|インサートと薪棚|इन्सर्ट और लकड़ी खाना|Вставка и дровница|Вставка і дровітня|موقد مدمج ومخزن حطب
Angle vitré|Corner glass|Esquina acristalada|Angolo vetrato|Eckverglasung|Canto envidraçado|Üvegsarok|转角玻璃|コーナーガラス|कोने का काँच|Угловое стекло|Кутове скло|زاوية زجاجية
Trois faces|Three-sided|Tres caras|Trifacciale|Dreiseitig|Três faces|Háromoldalú|三面|三面|तीन तरफ़ा|Трёхсторонний|Тристоронній|ثلاث واجهات
Poêle contemporain|Contemporary stove|Estufa contemporánea|Stufa contemporanea|Moderner Ofen|Salamandra contemporânea|Modern kályha|现代火炉|モダンストーブ|समकालीन स्टोव|Современная печь|Сучасна піч|مدفأة معاصرة
Poêle rond|Round stove|Estufa redonda|Stufa rotonda|Runder Ofen|Salamandra redonda|Kerek kályha|圆形火炉|円筒ストーブ|गोल स्टोव|Круглая печь|Кругла піч|مدفأة دائرية
Poêle en fonte|Cast-iron stove|Estufa de hierro fundido|Stufa in ghisa|Gusseisenofen|Salamandra de ferro fundido|Öntöttvas kályha|铸铁火炉|鋳鉄ストーブ|ढलवाँ लोहे का स्टोव|Чугунная печь|Чавунна піч|مدفأة حديد زهر
Bioéthanol|Bioethanol|Bioetanol|Bioetanolo|Bioethanol|Bioetanol|Bioetanol|生物乙醇|バイオエタノール|बायोएथेनॉल|Биоэтанол|Біоетанол|إيثانول حيوي
Insert vitré|Glazed insert|Casete acristalado|Inserto vetrato|Verglaster Einsatz|Recuperador envidraçado|Üveges betét|玻璃嵌入炉|ガラス付インサート|काँच वाला इन्सर्ट|Вставка со стеклом|Вставка зі склом|موقد زجاجي مدمج
Moulurée|Moulded|Moldurada|Modanata|Profiliert|Moldurada|Profilozott|线脚式|モールディング|मोल्डिंग वाली|С молдингом|З молдингом|مزخرفة
Galbée|Curved|Curvada|Sagomata|Geschwungen|Curva|Ívelt|曲线式|曲線|घुमावदार|Изогнутая|Вигнута|منحنية
Mur lisse|Plain wall|Pared lisa|Parete liscia|Glatte Wand|Parede lisa|Sima fal|平整墙面|フラット壁|सपाट दीवार|Гладкая стена|Гладка стіна|جدار أملس
Portique|Portal|Pórtico|Portale|Portal|Pórtico|Keret|门框式|門型|पोर्टल|Портал|Портал|إطار
Enduit lisse|Smooth plaster|Enlucido liso|Intonaco liscio|Glattputz|Reboco liso|Sima vakolat|光面抹灰|平滑漆喰|चिकना पलस्तर|Гладкая штукатурка|Гладка штукатурка|جص أملس
Inox brossé|Brushed stainless steel|Acero inox cepillado|Acciaio inox spazzolato|Edelstahl gebürstet|Inox escovado|Szálcsiszolt inox|拉丝不锈钢|ヘアライン仕上げステンレス|ब्रश्ड स्टेनलेस स्टील|Шлифованная нержавейка|Шліфована нержавійка|فولاذ مصقول
Laqué blanc|White lacquer|Lacado blanco|Laccato bianco|Weiß lackiert|Lacado branco|Fehér lakk|白色烤漆|白塗装|सफ़ेद लैकर|Белый лак|Білий лак|أبيض مطلي
Laqué noir|Black lacquer|Lacado negro|Laccato nero|Schwarz lackiert|Lacado preto|Fekete lakk|黑色烤漆|黒塗装|काला लैकर|Чёрный лак|Чорний лак|أسود مطلي
Vieux chêne|Old oak|Roble viejo|Rovere antico|Alteiche|Carvalho velho|Öreg tölgy|老橡木|古材オーク|पुराना ओक|Старый дуб|Старий дуб|بلوط قديم
Foyer|Firebox|Hogar|Focolare|Feuerraum|Fornalha|Tűztér|炉膛|火室|अग्निकक्ष|Топка|Топка|حجرة النار
Forme du poêle|Stove shape|Forma de la estufa|Forma della stufa|Ofenform|Forma da salamandra|Kályha formája|火炉造型|ストーブの形|स्टोव का आकार|Форма печи|Форма печі|شكل المدفأة
Contemporain|Contemporary|Contemporáneo|Contemporaneo|Modern|Contemporâneo|Kortárs|现代|モダン|समकालीन|Современный|Сучасний|معاصر
Fonte ancienne|Antique cast iron|Hierro fundido antiguo|Ghisa antica|Gusseisen antik|Ferro fundido antigo|Antik öntöttvas|古典铸铁|アンティーク鋳鉄|प्राचीन ढलवाँ लोहा|Старинный чугун|Старовинний чавун|حديد زهر قديم
Pierre, à accumulation|Stone, heat-storing|Piedra, de acumulación|Pietra, ad accumulo|Stein, Speicherofen|Pedra, de acumulação|Kő, hőtárolós|蓄热石材|蓄熱石|पत्थर, ऊष्मा-संचयी|Каменная, теплоёмкая|Кам’яна, теплоємна|حجر يخزن الحرارة
Globe|Globe|Globo|Globo|Kugel|Globo|Gömb|球形|球形|गोला|Шар|Куля|كرة
Goutte|Teardrop|Gota|Goccia|Tropfen|Gota|Csepp|水滴形|しずく形|बूँद|Капля|Крапля|قطرة
Feu|Fire|Fuego|Fuoco|Feuer|Fogo|Tűz|火|火|आग|Огонь|Вогонь|نار
Allumé|Lit|Encendido|Acceso|An|Aceso|Ég|点燃|点火|जलती हुई|Горит|Горить|مشتعل
Éteint|Out|Apagado|Spento|Aus|Apagado|Kialudt|熄灭|消火|बुझी हुई|Погашен|Погашено|مطفأ
Combustible|Fuel|Combustible|Combustibile|Brennstoff|Combustível|Tüzelőanyag|燃料|燃料|ईंधन|Топливо|Паливо|الوقود
Gaz|Gas|Gas|Gas|Gas|Gás|Gáz|燃气|ガス|गैस|Газ|Газ|غاز
Intensité du feu|Fire intensity|Intensidad del fuego|Intensità del fuoco|Feuerstärke|Intensidade do fogo|Tűz erőssége|火势|火の強さ|आग की तीव्रता|Сила огня|Сила вогню|شدة النار
Hauteur des flammes|Flame height|Altura de las llamas|Altezza delle fiamme|Flammenhöhe|Altura das chamas|Lángmagasság|火焰高度|炎の高さ|लपटों की ऊँचाई|Высота пламени|Висота полум’я|ارتفاع اللهب
Étincelles|Sparks|Chispas|Scintille|Funken|Faíscas|Szikrák|火星|火の粉|चिंगारियाँ|Искры|Іскри|شرر
Fumée|Smoke|Humo|Fumo|Rauch|Fumo|Füst|烟|煙|धुआँ|Дым|Дим|دخان
Bûches|Logs|Leños|Ceppi|Holzscheite|Achas|Hasábok|木柴|薪|लट्ठे|Поленья|Поліна|قطع الحطب
Hauteur sous le foyer|Height below firebox|Altura bajo el hogar|Altezza sotto il focolare|Höhe unter dem Feuerraum|Altura sob a fornalha|Magasság a tűztér alatt|炉底高度|炉下の高さ|अग्निकक्ष के नीचे ऊँचाई|Высота под топкой|Висота під топкою|الارتفاع تحت الموقد
Hauteur du seuil|Sill height|Altura del umbral|Altezza della soglia|Schwellenhöhe|Altura da soleira|Küszöbmagasság|炉口底高|開口下端の高さ|देहली की ऊँचाई|Высота порога|Висота порога|ارتفاع العتبة
Ouverture du foyer|Fireplace opening|Abertura del hogar|Apertura del focolare|Kaminöffnung|Abertura da lareira|Tűztér nyílása|炉口|開口部|अग्निकुंड का मुँह|Проём топки|Отвір топки|فتحة الموقد
Arc|Arch|Arco|Arco|Bogen|Arco|Boltív|拱形|アーチ|मेहराब|Арка|Арка|قوس
Plein cintre|Round arch|Medio punto|Tutto sesto|Rundbogen|Volta perfeita|Félköríves|半圆拱|半円アーチ|अर्धवृत्त|Полукруглая|Напівкругла|نصف دائري
Jambages et linteau|Jambs and lintel|Jambas y dintel|Piedritti e architrave|Wangen und Sturz|Ombreiras e lintel|Oldalpillér és szemöldök|侧柱与门楣|脇柱とまぐさ|पार्श्व स्तंभ और लिंटल|Стойки и перемычка|Стійки та перемичка|الأعمدة والعتبة العليا
Largeur des jambages|Jamb width|Ancho de las jambas|Larghezza piedritti|Wangenbreite|Largura das ombreiras|Pillérszélesség|侧柱宽度|脇柱の幅|स्तंभ की चौड़ाई|Ширина стоек|Ширина стійок|عرض الأعمدة
Hauteur de la poutre|Beam height|Altura de la viga|Altezza della trave|Balkenhöhe|Altura da viga|Gerendamagasság|木梁高度|梁の高さ|शहतीर की ऊँचाई|Высота балки|Висота балки|ارتفاع العارضة
Hauteur du linteau|Lintel height|Altura del dintel|Altezza architrave|Sturzhöhe|Altura do lintel|Szemöldök magassága|门楣高度|まぐさの高さ|लिंटल की ऊँचाई|Высота перемычки|Висота перемички|ارتفاع العتبة العليا
Hauteur de l’âtre|Hearth height|Altura del hogar|Altezza del piano fuoco|Höhe der Feuerstelle|Altura da lareira|Tűzpad magassága|炉床高度|炉床の高さ|चूल्हे की ऊँचाई|Высота очага|Висота вогнища|ارتفاع قاعدة النار
Débord de la poutre|Beam overhang|Vuelo de la viga|Sporgenza della trave|Balkenüberstand|Saliência da viga|Gerenda túlnyúlása|木梁外挑|梁の張り出し|शहतीर का निकास|Вынос балки|Виліт балки|بروز العارضة
Poutre|Beam|Viga|Trave|Balken|Viga|Gerenda|木梁|梁|शहतीर|Балка|Балка|عارضة
Vitrage et cadre|Glass and frame|Cristal y marco|Vetro e cornice|Glas und Rahmen|Vidro e moldura|Üveg és keret|玻璃与边框|ガラスと枠|काँच और चौखट|Стекло и рама|Скло й рама|الزجاج والإطار
Ouverture de la porte|Door opening|Apertura de la puerta|Apertura dello sportello|Türöffnung|Abertura da porta|Ajtónyitás|炉门开启方式|扉の開き方|दरवाज़ा खुलना|Открывание дверцы|Відкривання дверцят|فتح الباب
Un vantail|Single door|Una hoja|Un'anta|Einflügelig|Uma folha|Egyszárnyú|单扇|片開き|एक पल्ला|Одна створка|Одна стулка|درفة واحدة
Deux vantaux|Double doors|Dos hojas|Due ante|Zweiflügelig|Duas folhas|Kétszárnyú|双扇|両開き|दो पल्ले|Две створки|Дві стулки|درفتان
Relevable|Lift-up|Elevable|A saliscendi|Hochschiebbar|Guilhotina|Felhúzható|上提式|上げ下げ式|ऊपर उठने वाला|Подъёмная|Підйомна|ترفع للأعلى
Ressort|Spring|Muelle|Molla|Feder|Mola|Rugós|弹簧|スプリング|स्प्रिंग|Пружина|Пружина|نابض
Épaisseur du cadre|Frame thickness|Grosor del marco|Spessore cornice|Rahmenstärke|Espessura da moldura|Keretvastagság|边框厚度|枠の厚み|चौखट की मोटाई|Толщина рамы|Товщина рами|سماكة الإطار
Matériau du cadre|Frame material|Material del marco|Materiale cornice|Rahmenmaterial|Material da moldura|Keret anyaga|边框材料|枠の素材|चौखट की सामग्री|Материал рамы|Матеріал рами|مادة الإطار
Cadre du foyer|Fireplace frame|Marco del hogar|Cornice del focolare|Kaminrahmen|Moldura da lareira|Tűztér kerete|炉口边框|暖炉の枠|अग्निकुंड की चौखट|Рама топки|Рама топки|إطار الموقد
Intérieur du foyer|Firebox interior|Interior del hogar|Interno del focolare|Feuerraum innen|Interior da fornalha|Tűztér belseje|炉膛内部|火室の内側|अग्निकक्ष का भीतर|Внутри топки|Усередині топки|داخل الموقد
Parois|Walls|Paredes|Pareti|Wände|Paredes|Falak|内壁|内壁|दीवारें|Стенки|Стінки|الجدران
Brique noircie|Blackened brick|Ladrillo ennegrecido|Mattone annerito|Geschwärzter Ziegel|Tijolo enegrecido|Kormos tégla|熏黑砖|すす黒レンガ|काली पड़ी ईंट|Закопчённый кирпич|Закіптюжена цегла|طوب مسود
Panneaux rainurés|Grooved panels|Paneles ranurados|Pannelli scanalati|Gerillte Platten|Painéis ranhurados|Bordázott lapok|凹槽板|溝付きパネル|खाँचेदार पैनल|Рифлёные панели|Рифлені панелі|ألواح محززة
Fonte|Cast iron|Hierro fundido|Ghisa|Gusseisen|Ferro fundido|Öntöttvas|铸铁|鋳鉄|ढलवाँ लोहा|Чугун|Чавун|حديد زهر
Plaque de fond en fonte|Cast-iron fireback|Placa trasera de hierro|Piastra in ghisa|Kaminplatte aus Gusseisen|Placa de fundo em ferro|Öntöttvas hátlap|铸铁背板|鋳鉄の背板|ढलवाँ पिछली प्लेट|Чугунная плита|Чавунна плита|لوح خلفي من الحديد
Porte-bûches|Log holder|Soporte de leños|Reggilegna|Holzhalter|Suporte de lenha|Fatartó|柴架|薪受け|लट्ठा-धारक|Подставка для дров|Підставка для дров|حامل الحطب
Chenets|Andirons|Morillos|Alari|Feuerböcke|Cães de lareira|Tűzikutyák|柴架铁狗|アンドアイアン|अंगीठी-स्टैंड|Таганы|Тагани|حوامل الحطب
Grille|Grate|Parrilla|Griglia|Rost|Grelha|Rostély|炉篦|火格子|जाली|Решётка|Решітка|شبك
Sol et banquette|Floor and bench|Suelo y banco|Pavimento e panca|Boden und Bank|Chão e banco|Padló és pad|地面与台座|床とベンチ|फ़र्श और बेंच|Пол и скамья|Підлога й лава|الأرضية والمقعد
Banquette|Bench|Banco|Panca|Bank|Banco|Pad|台座|ベンチ|बेंच|Скамья|Лава|مقعد
Dalle devant le foyer|Hearth slab|Losa ante el hogar|Lastra davanti al focolare|Platte vor dem Kamin|Laje diante da lareira|Lap a tűztér előtt|炉前石板|炉前の石板|अग्निकुंड के आगे स्लैब|Плита перед топкой|Плита перед топкою|بلاطة أمام الموقد
Dalle de sol|Floor slab|Losa de suelo|Lastra a pavimento|Bodenplatte|Laje de chão|Padlólap|地面石板|床の石板|फ़र्श की स्लैब|Напольная плита|Підлогова плита|بلاطة أرضية
Débord de chaque côté|Overhang each side|Vuelo a cada lado|Sporgenza per lato|Überstand je Seite|Saliência de cada lado|Túlnyúlás oldalanként|两侧外伸|左右の張り出し|हर तरफ़ निकास|Вынос с каждой стороны|Виліт з кожного боку|البروز من كل جانب
Avancée|Projection|Saliente|Avanzamento|Ausladung|Avanço|Kinyúlás|前伸|前への出|आगे निकास|Вынос вперёд|Виступ уперед|البروز الأمامي
Matériau de la dalle|Slab material|Material de la losa|Materiale lastra|Plattenmaterial|Material da laje|Lap anyaga|石板材料|石板の素材|स्लैब की सामग्री|Материал плиты|Матеріал плити|مادة البلاطة
Matériau de la banquette|Bench material|Material del banco|Materiale panca|Bankmaterial|Material do banco|Pad anyaga|台座材料|ベンチの素材|बेंच की सामग्री|Материал скамьи|Матеріал лави|مادة المقعد
Matériau de l’appareil|Stove material|Material del aparato|Materiale dell'apparecchio|Gerätematerial|Material do aparelho|Készülék anyaga|炉体材料|本体の素材|उपकरण की सामग्री|Материал печи|Матеріал печі|مادة الجهاز
Serviteur|Fire tools|Utensilios de chimenea|Set attrezzi|Kaminbesteck|Utensílios de lareira|Kandallókészlet|壁炉工具|暖炉用具|अंगीठी औज़ार|Каминный набор|Камінний набір|أدوات المدفأة
Niche à bûches|Log niche|Nicho para leña|Nicchia portalegna|Holznische|Nicho de lenha|Fatároló fülke|柴火龛|薪の棚|लकड़ी का आला|Ниша для дров|Ніша для дров|كوة الحطب
Niche|Niche|Nicho|Nicchia|Nische|Nicho|Fülke|壁龛|ニッチ|आला|Ниша|Ніша|كوة
Des deux côtés|Both sides|A ambos lados|Su entrambi i lati|Beidseitig|Dos dois lados|Mindkét oldalon|两侧|両側|दोनों ओर|С обеих сторон|З обох боків|على الجانبين
Hotte et trumeau|Hood and overmantel|Campana y trumeau|Cappa e specchiera|Haube und Aufsatz|Chaminé e espelho|Kürtő és tükör|烟罩与上饰|フードと上部飾り|हुड और ऊपरी सज्जा|Вытяжка и надкаминье|Витяжка та надкамин|الغطاء والزخرفة العلوية
Hotte|Hood|Campana|Cappa|Haube|Campânula|Kürtő|烟罩|フード|हुड|Вытяжка|Витяжка|غطاء المدخنة
Hotte courbe|Curved hood|Campana curva|Cappa curva|Geschwungene Haube|Campânula curva|Íves kürtő|弧形烟罩|曲線フード|घुमावदार हुड|Изогнутая вытяжка|Вигнута витяжка|غطاء منحن
Au-dessus|Above|Encima|Sopra|Darüber|Por cima|Felette|上方|上部|ऊपर|Сверху|Зверху|في الأعلى
Rien|Nothing|Nada|Niente|Nichts|Nada|Semmi|无|なし|कुछ नहीं|Ничего|Нічого|لا شيء
Miroir et corniche|Mirror and cornice|Espejo y cornisa|Specchio e cornice|Spiegel und Gesims|Espelho e cornija|Tükör és párkány|镜子与檐口|鏡とコーニス|दर्पण और कॉर्निस|Зеркало и карниз|Дзеркало й карниз|مرآة وكورنيش
Conduit et toit|Flue and roof|Conducto y tejado|Canna fumaria e tetto|Rauchrohr und Dach|Conduta e telhado|Kémény és tető|烟道与屋顶|煙突と屋根|चिमनी और छत|Дымоход и крыша|Димохід і дах|المدخنة والسقف
Tube métallique|Metal pipe|Tubo metálico|Tubo metallico|Metallrohr|Tubo metálico|Fémcső|金属管|金属管|धातु की नली|Металлическая труба|Металева труба|أنبوب معدني
Maçonné|Masonry|De obra|In muratura|Gemauert|Em alvenaria|Falazott|砌筑|組積造|चिनाई|Кладка|Мурований|مبني
Diamètre du tube|Pipe diameter|Diámetro del tubo|Diametro del tubo|Rohrdurchmesser|Diâmetro do tubo|Csőátmérő|管径|管の直径|नली का व्यास|Диаметр трубы|Діаметр труби|قطر الأنبوب
Côté du conduit|Flue width|Lado del conducto|Lato della canna|Schachtbreite|Lado da conduta|Kürtő oldala|烟道边长|煙道の幅|चिमनी की भुजा|Сторона канала|Сторона каналу|عرض المدخنة
Hauteur du toit|Roof height|Altura del tejado|Altezza del tetto|Dachhöhe|Altura do telhado|Tetőmagasság|屋顶高度|屋根の高さ|छत की ऊँचाई|Высота крыши|Висота даху|ارتفاع السطح
Hauteur sous plafond|Ceiling height|Altura del techo|Altezza del soffitto|Deckenhöhe|Pé-direito|Belmagasság|天花板高度|天井高|कमरे की ऊँचाई|Высота потолка|Висота стелі|ارتفاع السقف
Solin|Flashing|Babero|Scossalina|Dacheinfassung|Rufo|Szegély|泛水|雨押え|फ्लैशिंग|Фартук|Фартух|حاجز مائي
Taille du solin|Flashing size|Tamaño del babero|Dimensione scossalina|Größe der Einfassung|Tamanho do rufo|Szegély mérete|泛水尺寸|雨押えの大きさ|फ्लैशिंग का आकार|Размер фартука|Розмір фартуха|حجم الحاجز
Plaque|Plate|Placa|Piastra|Platte|Placa|Lemez|盖板|プレート|प्लेट|Пластина|Пластина|لوح
Mitre|Chimney pot|Caperuza|Comignolo|Kaminaufsatz|Capelo|Kéményfej|烟囱帽|煙突帽|चिमनी टोपी|Оголовок|Оголовок|رأس المدخنة
Matériau du tube|Pipe material|Material del tubo|Materiale del tubo|Rohrmaterial|Material do tubo|Cső anyaga|管材|管の素材|नली की सामग्री|Материал трубы|Матеріал труби|مادة الأنبوب
Tablette, poutre, banquette|Shelf, beam, bench|Repisa, viga, banco|Mensola, trave, panca|Sims, Balken, Bank|Prateleira, viga, banco|Polc, gerenda, pad|搁板、木梁、台座|棚・梁・ベンチ|शेल्फ़, शहतीर, बेंच|Полка, балка, скамья|Полиця, балка, лава|رف وعارضة ومقعد
Feux de camp|Campfires|Hogueras|Falò|Lagerfeuer|Fogueiras|Tábortüzek|营火|焚き火|अलाव|Костры|Багаття|نيران المخيم
Feu de camp|Campfire|Hoguera|Falò|Lagerfeuer|Fogueira|Tábortűz|篝火|焚き火|अलाव|Костёр|Багаття|نار المخيم
Camping|Camping|Camping|Campeggio|Camping|Campismo|Kemping|露营|キャンプ|कैंपिंग|Кемпинг|Кемпінг|تخييم
Barbecues|Barbecues|Barbacoas|Barbecue|Grills|Churrasqueiras|Grillek|烧烤炉|バーベキュー|बारबेक्यू|Барбекю|Барбекю|شوايات
Brasero|Fire bowl|Brasero|Braciere|Feuerschale|Braseiro|Tűztál|火盆|ファイヤーボウル|अंगारपात्र|Чаша для огня|Чаша для вогню|موقد مفتوح
Torches|Torches|Antorchas|Torce|Fackeln|Tochas|Fáklyák|火把|トーチ|मशालें|Факелы|Смолоскипи|مشاعل
Bûche finlandaise|Swedish torch log|Tronco finlandés|Ceppo finlandese|Schwedenfeuer|Tronco finlandês|Finn fáklya|芬兰火炬木|スウェーデントーチ|स्वीडिश टॉर्च लट्ठा|Финская свеча|Фінська свічка|جذع فنلندي
Table à feu|Fire table|Mesa de fuego|Tavolo fuoco|Feuertisch|Mesa de fogo|Tűzasztal|火桌|ファイヤーテーブル|अग्नि मेज़|Стол-костёр|Стіл-вогнище|طاولة نار
Bûcher|Log store|Leñero|Legnaia|Holzlager|Lenheiro|Fatároló|柴架|薪棚|लकड़ी भंडार|Дровница|Дровітня|مخزن حطب
Tente dôme|Dome tent|Tienda iglú|Tenda a cupola|Kuppelzelt|Tenda iglu|Kupolasátor|圆顶帐篷|ドームテント|गुंबद तंबू|Купольная палатка|Купольний намет|خيمة قبة
Tente canadienne|Ridge tent|Tienda canadiense|Tenda canadese|Firstzelt|Tenda canadiana|Háromszögsátor|人字帐篷|三角テント|तिकोना तंबू|Двускатная палатка|Двосхилий намет|خيمة مثلثة
Tipi|Tipi|Tipi|Tipi|Tipi|Tipi|Tipi|圆锥帐篷|ティピー|टीपी|Типи|Тіпі|تيبي
Marmite sur trépied|Cauldron on tripod|Olla sobre trípode|Pentola su treppiede|Kessel am Dreibein|Panela em tripé|Bogrács állványon|三脚架吊锅|三脚吊り鍋|तिपाई पर हाँडी|Котелок на треноге|Казанок на тринозі|قدر على حامل
Lanterne|Lantern|Farol|Lanterna|Laterne|Lanterna|Lámpás|提灯|ランタン|लालटेन|Фонарь|Ліхтар|فانوس
Chaise pliante|Folding chair|Silla plegable|Sedia pieghevole|Klappstuhl|Cadeira dobrável|Összecsukható szék|折叠椅|折りたたみ椅子|मुड़ने वाली कुर्सी|Складной стул|Складаний стілець|كرسي قابل للطي
Table pliante|Folding table|Mesa plegable|Tavolo pieghevole|Klapptisch|Mesa dobrável|Összecsukható asztal|折叠桌|折りたたみテーブル|मुड़ने वाली मेज़|Складной стол|Складаний стіл|طاولة قابلة للطي
Glacière|Cool box|Nevera portátil|Borsa frigo|Kühlbox|Geleira|Hűtőláda|冷藏箱|クーラーボックス|कूलर बॉक्स|Сумка-холодильник|Сумка-холодильник|صندوق تبريد
Réchaud|Camping stove|Hornillo|Fornellino|Campingkocher|Fogareiro|Kempingfőző|便携炉|シングルバーナー|कैंपिंग चूल्हा|Горелка|Пальник|موقد تخييم
Matelas et duvet|Mat and sleeping bag|Esterilla y saco|Materassino e sacco a pelo|Matte und Schlafsack|Colchonete e saco-cama|Matrac és hálózsák|睡垫与睡袋|マットと寝袋|गद्दा और स्लीपिंग बैग|Коврик и спальник|Килимок і спальник|فراش وكيس نوم
Charbon sur pieds|Charcoal on legs|Carbón con patas|Carbone su gambe|Holzkohle auf Beinen|Carvão com pés|Lábas faszenes|立式木炭炉|脚付き炭火|पैरों वाला कोयला|Угольный на ножках|Вугільний на ніжках|فحم بأرجل
Barbecue boule|Kettle grill|Barbacoa de bola|Barbecue a sfera|Kugelgrill|Churrasqueira esférica|Gömbgrill|圆形烤炉|ケトルグリル|केटल ग्रिल|Шаровой гриль|Кулястий гриль|شواية كروية
Barbecue à gaz|Gas grill|Barbacoa de gas|Barbecue a gas|Gasgrill|Churrasqueira a gás|Gázgrill|燃气烤炉|ガスグリル|गैस ग्रिल|Газовый гриль|Газовий гриль|شواية غاز
Barbecue maçonné|Masonry barbecue|Barbacoa de obra|Barbecue in muratura|Gemauerter Grill|Churrasqueira de alvenaria|Falazott grill|砌筑烤炉|石組みバーベキュー|चिनाई बारबेक्यू|Каменный мангал|Мурований мангал|شواية مبنية
Plancha|Plancha|Plancha|Piastra|Plancha|Chapa|Plancha|铁板烧|プランチャ|प्लांचा|Планча|Планча|صاج شواء
Œuf en céramique|Ceramic egg|Huevo de cerámica|Uovo in ceramica|Keramik-Ei|Ovo de cerâmica|Kerámia tojás|陶瓷蛋形炉|セラミックエッグ|सिरेमिक अंडा|Керамический гриль|Керамічний гриль|بيضة سيراميك
Fumoir|Smoker|Ahumador|Affumicatore|Smoker|Defumador|Füstölő|烟熏炉|スモーカー|स्मोकर|Коптильня|Коптильня|مدخنة طعام
Espacement|Spacing|Separación|Distanza|Abstand|Espaçamento|Távolság|间距|間隔|अंतर|Интервал|Інтервал|التباعد
Remplissage|Fill level|Llenado|Riempimento|Füllung|Enchimento|Töltöttség|装填量|充填量|भराव|Заполнение|Заповнення|الامتلاء
Composition|Composition|Composición|Composizione|Aufbau|Composição|Összeállítás|组合|構成|संरचना|Состав|Склад|التركيب
Montage du bois|Wood layout|Montaje de la leña|Disposizione della legna|Holzaufbau|Montagem da lenha|Fa elrendezése|木柴摆法|薪の組み方|लकड़ी की सजावट|Укладка дров|Укладання дров|ترتيب الحطب
Croisé|Criss-cross|Cruzado|Incrociato|Gekreuzt|Cruzado|Keresztezett|交叉|井桁|आड़ा-तिरछा|Колодцем|Колодязем|متقاطع
Étoile|Star|Estrella|Stella|Stern|Estrela|Csillag|星形|星形|तारा|Звезда|Зірка|نجمة
Cercle de pierres|Stone ring|Círculo de piedras|Cerchio di pietre|Steinkreis|Círculo de pedras|Kőkör|石圈|石の囲い|पत्थरों का घेरा|Круг из камней|Коло з каменів|دائرة حجارة
Vasque|Bowl|Cuenco|Ciotola|Schale|Taça|Tál|盆形|ボウル|कटोरा|Чаша|Чаша|وعاء
Sur pied|On stand|Con pie|Su piede|Auf Fuß|Com pé|Talpas|带座|スタンド付き|स्टैंड पर|На ножке|На ніжці|على قاعدة
Cage|Cage|Jaula|Gabbia|Korb|Gaiola|Kosár|笼形|かご形|पिंजरा|Корзина|Кошик|قفص
Ronde|Round|Redonda|Rotonda|Rund|Redonda|Kerek|圆形|丸形|गोल|Круглый|Круглий|دائرية
Entrée|Entrance|Entrada|Ingresso|Eingang|Entrada|Bejárat|入口|入口|प्रवेश|Вход|Вхід|المدخل
Ouverte|Open|Abierta|Aperta|Offen|Aberta|Nyitva|打开|開|खुला|Открыт|Відкрито|مفتوح
Fermée|Closed|Cerrada|Chiusa|Geschlossen|Fechada|Zárva|关闭|閉|बंद|Закрыт|Закрито|مغلق
Ouverture du couvercle|Lid opening|Apertura de la tapa|Apertura del coperchio|Deckelöffnung|Abertura da tampa|Fedél nyitása|盖子开度|ふたの開き|ढक्कन खुलना|Открытие крышки|Відкриття кришки|فتح الغطاء
Pare-vent|Windshield|Cortavientos|Paravento|Windschutz|Corta-vento|Szélvédő|挡风板|風よけ|पवन-रोधक|Ветрозащита|Вітрозахист|حاجز الريح
Grillades|Food on the grill|Comida en la parrilla|Cibo alla griglia|Grillgut|Grelhados|Grillételek|烤肉|焼き物|ग्रिल भोजन|Еда на гриле|Їжа на грилі|مشويات
Casserole|Saucepan|Cazo|Pentola|Topf|Panela|Lábas|锅|鍋|पतीला|Кастрюля|Каструля|قدر
Aspect|Appearance|Aspecto|Aspetto|Aussehen|Aspeto|Megjelenés|外观|外観|रूप|Внешний вид|Зовнішній вигляд|المظهر
Seconde couleur|Second colour|Segundo color|Secondo colore|Zweite Farbe|Segunda cor|Második szín|第二颜色|2色目|दूसरा रंग|Второй цвет|Другий колір|اللون الثاني
Kaki|Khaki|Caqui|Cachi|Khaki|Caqui|Khaki|卡其色|カーキ|ख़ाकी|Хаки|Хакі|كاكي
Sable|Sand|Arena|Sabbia|Sand|Areia|Homok|沙色|サンド|रेतीला|Песочный|Пісочний|رملي
Turquoise|Turquoise|Turquesa|Turchese|Türkis|Turquesa|Türkiz|青绿色|ターコイズ|फ़िरोज़ी|Бирюзовый|Бірюзовий|فيروزي
Feux d’artifice|Fireworks|Fuegos artificiales|Fuochi d'artificio|Feuerwerk|Fogo de artifício|Tűzijáték|烟花|花火|आतिशबाज़ी|Фейерверк|Феєрверк|ألعاب نارية
Bouquet final|Grand finale|Traca final|Gran finale|Großes Finale|Grande final|Nagy finálé|终场齐放|フィナーレ|भव्य समापन|Большой финал|Великий фінал|الختام الكبير
Pivoine|Peony|Peonía|Peonia|Päonie|Peónia|Bazsarózsa|牡丹|牡丹|पियोनी|Пион|Півонія|فاوانيا
Chrysanthème|Chrysanthemum|Crisantemo|Crisantemo|Chrysantheme|Crisântemo|Krizantém|菊花|菊|गुलदाउदी|Хризантема|Хризантема|أقحوان
Bleu, blanc, rouge|Blue, white, red|Azul, blanco, rojo|Blu, bianco, rosso|Blau, Weiß, Rot|Azul, branco, vermelho|Kék, fehér, piros|蓝白红|青・白・赤|नीला, सफ़ेद, लाल|Сине-бело-красный|Синьо-біло-червоний|أزرق وأبيض وأحمر
Saule doré|Golden willow|Sauce dorado|Salice dorato|Goldene Weide|Salgueiro dourado|Arany fűz|金柳|金の柳|सुनहरा विलो|Золотая ива|Золота верба|صفصاف ذهبي
Saule|Willow|Sauce|Salice|Weide|Salgueiro|Fűz|柳|柳|विलो|Ива|Верба|صفصاف
Palmier|Palm|Palmera|Palma|Palme|Palmeira|Pálma|棕榈|椰子|ताड़|Пальма|Пальма|نخلة
Anneaux|Rings|Anillos|Anelli|Ringe|Anéis|Gyűrűk|光环|リング|छल्ले|Кольца|Кільця|حلقات
Anneau|Ring|Anillo|Anello|Ring|Anel|Gyűrű|圆环|リング|छल्ला|Кольцо|Кільце|حلقة
Cœurs|Hearts|Corazones|Cuori|Herzen|Corações|Szívek|爱心|ハート|दिल|Сердца|Серця|قلوب
Cœur|Heart|Corazón|Cuore|Herz|Coração|Szív|心形|ハート|दिल|Сердце|Серце|قلب
Scintillant|Glittering|Centelleante|Scintillante|Glitzernd|Cintilante|Csillogó|闪烁|きらめき|झिलमिल|Мерцающий|Мерехтливий|متلألئ
Mélange|Mixed|Mezcla|Misto|Gemischt|Mistura|Vegyes|混合|ミックス|मिश्रित|Смесь|Суміш|مزيج
Fontaine|Fountain|Fuente|Fontana|Fontäne|Fonte|Szökőkút|喷泉|噴水|फव्वारा|Фонтан|Фонтан|نافورة
Chandelles romaines|Roman candles|Candelas romanas|Candele romane|Römische Lichter|Velas romanas|Római gyertyák|罗马烛光|乱玉|रोमन कैंडल|Римские свечи|Римські свічки|شموع رومانية
Soleil tournant|Catherine wheel|Rueda de fuego|Girandola|Feuerrad|Roda de fogo|Tűzkerék|旋转烟花|回転花火|चक्री|Огненное колесо|Вогняне колесо|عجلة نارية
Multicolore|Multicolour|Multicolor|Multicolore|Mehrfarbig|Multicolor|Többszínű|多彩|多色|बहुरंगी|Разноцветный|Різнобарвний|متعدد الألوان
Or|Gold|Oro|Oro|Gold|Ouro|Arany|金色|金|सुनहरा|Золото|Золото|ذهبي
Argent|Silver|Plata|Argento|Silber|Prata|Ezüst|银色|銀|चाँदी|Серебро|Срібло|فضي
Couleurs|Colours|Colores|Colori|Farben|Cores|Színek|颜色|色|रंग|Цвета|Кольори|الألوان
Cadence de tir|Firing rate|Cadencia de disparo|Cadenza di lancio|Schussfolge|Cadência de tiro|Lövésütem|发射频率|打ち上げ間隔|दागने की गति|Темп стрельбы|Темп пострілів|معدل الإطلاق
Bombes par salve|Shells per salvo|Carcasas por salva|Bombe per salva|Bomben pro Salve|Bombas por salva|Bombák sortüzenként|每轮发数|一斉の発数|प्रति बौछार गोले|Залпов за раз|Зарядів за залп|قذائف في كل دفعة
Hauteur d’éclatement|Burst height|Altura de explosión|Altezza di scoppio|Explosionshöhe|Altura de explosão|Robbanási magasság|爆开高度|開花の高さ|फटने की ऊँचाई|Высота разрыва|Висота розриву|ارتفاع الانفجار
Diamètre des bouquets|Burst diameter|Diámetro de las explosiones|Diametro degli scoppi|Durchmesser der Effekte|Diâmetro das explosões|Robbanás átmérője|花径|花の直径|फैलाव का व्यास|Диаметр разрыва|Діаметр розриву|قطر الانفجار
Largeur du spectacle|Show width|Ancho del espectáculo|Larghezza dello spettacolo|Breite der Show|Largura do espetáculo|Műsor szélessége|表演宽度|ショーの幅|प्रदर्शन की चौड़ाई|Ширина шоу|Ширина шоу|عرض العرض
Vitesse|Speed|Velocidad|Velocità|Geschwindigkeit|Velocidade|Sebesség|速度|速さ|गति|Скорость|Швидкість|السرعة
Déclenchement dans la scène|Trigger in the scene|Disparo en la escena|Avvio nella scena|Auslösung in der Szene|Disparo na cena|Indítás a jelenetben|场景中的触发|シーンでの打ち上げ|दृश्य में आरंभ|Запуск в сцене|Запуск у сцені|الإطلاق في المشهد
Départ après|Start after|Inicio tras|Avvio dopo|Start nach|Início após|Indulás ennyi idő után|延迟启动|開始までの時間|आरंभ में देरी|Старт через|Старт через|يبدأ بعد
Durée du tir|Show duration|Duración del disparo|Durata dello spettacolo|Dauer der Show|Duração do disparo|Műsor hossza|燃放时长|打ち上げ時間|प्रदर्शन अवधि|Длительность|Тривалість|مدة العرض
Durée du tir (0 : sans fin)|Show duration (0: endless)|Duración del disparo (0: sin fin)|Durata dello spettacolo (0: senza fine)|Dauer der Show (0: endlos)|Duração do disparo (0: sem fim)|Műsor hossza (0: végtelen)|燃放时长（0：不停）|打ち上げ時間（0：無制限）|प्रदर्शन अवधि (0: अनंत)|Длительность (0: без конца)|Тривалість (0: без кінця)|مدة العرض (0: بلا نهاية)
Sans fin|Endless|Sin fin|Senza fine|Endlos|Sem fim|Végtelen|不停|無制限|अनंत|Без конца|Без кінця|بلا نهاية
Il part avec « Animer », après ce délai.|It starts with “Animate”, after this delay.|Empieza con «Animar», tras este tiempo.|Parte con «Anima», dopo questo ritardo.|Startet mit „Animieren“, nach dieser Zeit.|Começa com «Animar», após este tempo.|Az „Animálás” gombbal indul, ennyi idő után.|点击“动画”后，经过此延迟启动。|「アニメーション」開始後、この時間で始まります。|“एनिमेट” के बाद इस देरी से शुरू होता है।|Запускается с анимацией, после этой задержки.|Запускається з анімацією, після цієї затримки.|ينطلق مع التحريك بعد هذه المهلة.
Sans délai ni durée, il tire en continu.|With no delay or duration, it fires continuously.|Sin retardo ni duración, dispara sin parar.|Senza ritardo né durata, spara di continuo.|Ohne Verzögerung und Dauer läuft es ständig.|Sem atraso nem duração, dispara sem parar.|Késleltetés és időtartam nélkül folyamatos.|未设延迟和时长时会持续燃放。|遅延も時間もなければ、打ち上げ続けます。|बिना देरी या अवधि के लगातार चलता है।|Без задержки и длительности стреляет непрерывно.|Без затримки й тривалості стріляє безперервно.|بدون مهلة أو مدة يستمر الإطلاق.
Lancer depuis le début|Start from the beginning|Lanzar desde el principio|Avvia dall'inizio|Von vorn starten|Lançar do início|Indítás az elejétől|从头开始|最初から開始|शुरू से चलाएँ|Запустить с начала|Запустити з початку|تشغيل من البداية
Feu d’artifice dans|Fireworks in|Fuegos artificiales en|Fuochi d'artificio tra|Feuerwerk in|Fogo de artifício em|Tűzijáték ennyi múlva:|烟花倒计时|花火まで|आतिशबाज़ी में शेष|Фейерверк через|Феєрверк через|الألعاب النارية بعد
1 feu d’artifice|1 firework|1 fuego artificial|1 fuoco d'artificio|1 Feuerwerk|1 fogo de artifício|1 tűzijáték|1 处烟花|花火 1|1 आतिशबाज़ी|1 фейерверк|1 феєрверк|عرض ناري واحد
`;
function pose() { try { const o = typeof I18N_ORDER7 !== 'undefined' ? I18N_ORDER7 : ['en','es','it','de','pt','hu','zh','ja','hi','ru','uk','ar']; for (const l of TR.trim().split('\n')) { const [fr, ...t] = l.split('|'); t.forEach((x, i) => { const g = o[i]; if (!g) return; I18N[g] = I18N[g] || {}; if (I18N[g][fr] === undefined) I18N[g][fr] = x; }); } } catch (e) { console.warn('[feu] traductions', e); } }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pose); else pose(); addEventListener('load', pose);
window.BPO_feuLangues = { TR, pose };
})();
