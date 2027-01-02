/* BPO — traductions des pas japonais et allées de jardin (bpo-pasjaponais.js). Ordre : en es it de pt hu zh ja hi ru uk ar. Ne remplace jamais une traduction existante. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_pasjapLangues) return;
const TR = `
Pas japonais / allée|Stepping stones / path|Pasos japoneses / sendero|Passi giapponesi / vialetto|Trittsteine / Gartenweg|Passos japoneses / caminho|Tipegőkövek / kerti út|汀步 / 园路|飛び石 / 園路|स्टेपिंग स्टोन / पगडंडी|Пошаговая дорожка / аллея|Покрокова доріжка / алея|أحجار الخطو / ممر
Pierres naturelles|Natural stones|Piedras naturales|Pietre naturali|Natursteine|Pedras naturais|Természetes kövek|天然石|自然石|प्राकृतिक पत्थर|Природные камни|Природні камені|أحجار طبيعية
Ardoises|Slate slabs|Pizarras|Ardesie|Schieferplatten|Ardósias|Palalapok|板岩|スレート|स्लेट|Сланцевые плиты|Сланцеві плити|ألواح الأردواز
Jardin japonais|Japanese garden|Jardín japonés|Giardino giapponese|Japanischer Garten|Jardim japonês|Japánkert|日式庭园|日本庭園|जापानी उद्यान|Японский сад|Японський сад|حديقة يابانية
Dalles carrées|Square slabs|Losas cuadradas|Lastre quadrate|Quadratische Platten|Lajes quadradas|Négyzetes lapok|方形石板|正方形の敷石|चौकोर स्लैब|Квадратные плиты|Квадратні плити|بلاطات مربعة
Dalles longues décalées|Long staggered slabs|Losas largas desplazadas|Lastre lunghe sfalsate|Lange versetzte Platten|Lajes compridas desencontradas|Hosszú, eltolt lapok|错位长条石板|ずらした長尺の敷石|लंबे, खिसके हुए स्लैब|Длинные плиты со сдвигом|Довгі плити зі зсувом|بلاطات طويلة متخالفة
Dalles en deux rangées|Slabs in two rows|Losas en dos hileras|Lastre su due file|Platten in zwei Reihen|Lajes em duas filas|Lapok két sorban|双排石板|二列の敷石|दो पंक्तियों में स्लैब|Плиты в два ряда|Плити у два ряди|بلاطات في صفين
Dalles rondes|Round slabs|Losas redondas|Lastre rotonde|Runde Platten|Lajes redondas|Kerek lapok|圆形石板|丸い敷石|गोल स्लैब|Круглые плиты|Круглі плити|بلاطات مستديرة
Hexagones|Hexagons|Hexágonos|Esagoni|Sechsecke|Hexágonos|Hatszögek|六边形|六角形|षट्भुज|Шестиугольники|Шестикутники|سداسيات
Rondelles de bois|Log slices|Rodajas de tronco|Rondelle di legno|Baumscheiben|Rodelas de madeira|Fakorongok|原木切片|丸太の輪切り|लकड़ी के गोल टुकड़े|Спилы дерева|Спили дерева|شرائح جذوع
Traverses en bois|Timber sleepers|Traviesas de madera|Traversine di legno|Holzschwellen|Travessas de madeira|Fa talpfák|枕木|枕木|लकड़ी के स्लीपर|Деревянные шпалы|Дерев'яні шпали|عوارض خشبية
Platelage en bois|Timber boardwalk|Entarimado de madera|Passerella in legno|Holzsteg|Passadiço de madeira|Fa pallóút|木栈道|木道|लकड़ी का पटरा-पथ|Деревянный настил|Дерев'яний настил|ممشى خشبي
Opus incertum|Crazy paving|Opus incertum|Opus incertum|Polygonalpflaster|Opus incertum|Törtkő burkolat|碎拼石|乱張り|अनियमित पत्थर फ़र्श|Мощение колотым камнем|Мощення колотим каменем|رصف حجري عشوائي
Dalles à joints d'herbe|Slabs with grass joints|Losas con juntas de césped|Lastre con fughe erbose|Platten mit Rasenfugen|Lajes com juntas de relva|Lapok füves fugával|草缝石板|芝目地の敷石|घास के जोड़ों वाले स्लैब|Плиты с травяными швами|Плити з трав'яними швами|بلاطات بفواصل عشبية
Allée pavée|Cobbled path|Sendero adoquinado|Vialetto lastricato|Gepflasterter Weg|Caminho calcetado|Kockaköves út|铺石小路|石畳の小道|पत्थर जड़ी पगडंडी|Мощёная дорожка|Брукована доріжка|ممر مرصوف
Allée en briques|Brick path|Sendero de ladrillo|Vialetto in mattoni|Klinkerweg|Caminho de tijolo|Téglaút|砖铺小路|レンガの小道|ईंट की पगडंडी|Кирпичная дорожка|Цегляна доріжка|ممر من الطوب
Allée de gravier|Gravel path|Sendero de grava|Vialetto di ghiaia|Kiesweg|Caminho de gravilha|Kavicsos út|碎石小路|砂利の小道|बजरी की पगडंडी|Гравийная дорожка|Гравійна доріжка|ممر من الحصى
Dalles sur gravier|Slabs on gravel|Losas sobre grava|Lastre su ghiaia|Platten im Kiesbett|Lajes sobre gravilha|Lapok kavicságyban|碎石上的石板|砂利敷きの敷石|बजरी पर स्लैब|Плиты на гравии|Плити на гравії|بلاطات فوق الحصى
{0} m de long · {2} éléments · {1} m² posés|{0} m long · {2} pieces · {1} m² laid|{0} m de largo · {2} piezas · {1} m² colocados|{0} m di lunghezza · {2} elementi · {1} m² posati|{0} m lang · {2} Elemente · {1} m² verlegt|{0} m de comprimento · {2} peças · {1} m² assentes|{0} m hosszú · {2} elem · {1} m² lerakva|长 {0} m · {2} 块 · 铺设 {1} m²|長さ {0} m · {2} 個 · 敷設 {1} m²|{0} m लंबा · {2} टुकड़े · {1} m² बिछा|Длина {0} м · {2} элементов · уложено {1} м²|Довжина {0} м · {2} елементів · укладено {1} м²|الطول {0} م · {2} قطعة · {1} م² مرصوفة
{0} m de long · {1} m²|{0} m long · {1} m²|{0} m de largo · {1} m²|{0} m di lunghezza · {1} m²|{0} m lang · {1} m²|{0} m de comprimento · {1} m²|{0} m hosszú · {1} m²|长 {0} m · {1} m²|長さ {0} m · {1} m²|{0} m लंबा · {1} m²|Длина {0} м · {1} м²|Довжина {0} м · {1} м²|الطول {0} م · {1} م²
Forme du tracé|Path shape|Forma del trazado|Forma del tracciato|Form des Verlaufs|Forma do traçado|Nyomvonal alakja|路线形状|経路の形|मार्ग का आकार|Форма трассы|Форма траси|شكل المسار
Sinueux|Winding|Sinuoso|Sinuoso|Geschwungen|Sinuoso|Kanyargós|蜿蜒|蛇行|घुमावदार|Извилистая|Звивиста|متعرج
En arc|Arc|En arco|Ad arco|Bogen|Em arco|Ív|弧形|円弧|चाप|Дуга|Дуга|قوس
En équerre|L-shaped|En escuadra|A squadra|Rechtwinklig|Em esquadria|Derékszögű|直角形|L字形|समकोण|Под прямым углом|Під прямим кутом|بزاوية قائمة
Tour de bâtiment|Around a building|Alrededor del edificio|Attorno all'edificio|Um das Gebäude|À volta do edifício|Épület körül|环绕建筑|建物の周囲|भवन के चारों ओर|Вокруг здания|Навколо будівлі|حول المبنى
Points libres|Free points|Puntos libres|Punti liberi|Freie Punkte|Pontos livres|Szabad pontok|自由点|自由な点|स्वतंत्र बिंदु|Произвольные точки|Довільні точки|نقاط حرة
Éléments|Pieces|Piezas|Elementi|Elemente|Peças|Elemek|构件|部材|टुकड़े|Элементы|Елементи|القطع
Pierre naturelle|Natural stone|Piedra natural|Pietra naturale|Naturstein|Pedra natural|Természetes kő|天然石|自然石|प्राकृतिक पत्थर|Природный камень|Природний камінь|حجر طبيعي
Dalle rectangulaire|Rectangular slab|Losa rectangular|Lastra rettangolare|Rechteckplatte|Laje retangular|Téglalap alakú lap|矩形石板|長方形の敷石|आयताकार स्लैब|Прямоугольная плита|Прямокутна плита|بلاطة مستطيلة
Dalle ronde|Round slab|Losa redonda|Lastra rotonda|Runde Platte|Laje redonda|Kerek lap|圆形石板|丸い敷石|गोल स्लैब|Круглая плита|Кругла плита|بلاطة مستديرة
Hexagone|Hexagon|Hexágono|Esagono|Sechseck|Hexágono|Hatszög|六边形|六角形|षट्भुज|Шестиугольник|Шестикутник|سداسي
Rondelle de bois|Log slice|Rodaja de tronco|Rondella di legno|Baumscheibe|Rodela de madeira|Fakorong|原木切片|丸太の輪切り|लकड़ी का गोल टुकड़ा|Спил дерева|Спил дерева|شريحة جذع
Planche ou traverse|Plank or sleeper|Tabla o traviesa|Tavola o traversina|Bohle oder Schwelle|Tábua ou travessa|Palló vagy talpfa|木板或枕木|板または枕木|तख़्ता या स्लीपर|Доска или шпала|Дошка або шпала|لوح أو عارضة
Pavés|Setts|Adoquines|Cubetti|Pflastersteine|Paralelepípedos|Kockakövek|铺路石|敷石ブロック|फ़र्शी पत्थर|Брусчатка|Бруківка|حجارة رصف
Revêtement continu|Continuous surface|Revestimiento continuo|Rivestimento continuo|Durchgehender Belag|Revestimento contínuo|Folytonos burkolat|连续铺面|連続舗装|सतत सतह|Сплошное покрытие|Суцільне покриття|سطح متصل
Béton gris|Grey concrete|Hormigón gris|Calcestruzzo grigio|Grauer Beton|Betão cinzento|Szürke beton|灰色混凝土|グレーのコンクリート|स्लेटी कंक्रीट|Серый бетон|Сірий бетон|خرسانة رمادية
Dallage clair|Light paving|Pavimento claro|Lastricato chiaro|Heller Plattenbelag|Pavimento claro|Világos burkolat|浅色铺地|明るい舗石|हल्का फ़र्श|Светлое мощение|Світле мощення|رصف فاتح
Pin traité|Treated pine|Pino tratado|Pino trattato|Kiefer imprägniert|Pinho tratado|Kezelt fenyő|防腐松木|防腐処理パイン|उपचारित चीड़|Обработанная сосна|Оброблена сосна|صنوبر معالج
Bois exotique|Tropical hardwood|Madera tropical|Legno esotico|Tropenholz|Madeira exótica|Trópusi fa|热带硬木|熱帯産広葉樹|उष्णकटिबंधीय लकड़ी|Тропическая древесина|Тропічна деревина|خشب استوائي
Bois grisé|Weathered wood|Madera agrisada|Legno ingrigito|Vergrautes Holz|Madeira acinzentada|Megszürkült fa|灰化木材|灰色に風化した木|धूसर पड़ी लकड़ी|Посеревшая древесина|Посіріла деревина|خشب مائل للرمادي
Dalles de granit|Granite slabs|Losas de granito|Lastre di granito|Granitplatten|Lajes de granito|Gránitlapok|花岗岩石板|御影石の敷石|ग्रेनाइट स्लैब|Гранитные плиты|Гранітні плити|بلاطات غرانيت
Longueur (sens de la marche)|Length (walking direction)|Longitud (sentido de la marcha)|Lunghezza (senso di marcia)|Länge (in Gehrichtung)|Comprimento (sentido da marcha)|Hossz (járásirányban)|长度（行走方向）|長さ（歩く方向）|लंबाई (चलने की दिशा)|Длина (по ходу движения)|Довжина (за ходом руху)|الطول (اتجاه السير)
Largeur (en travers)|Width (across)|Anchura (transversal)|Larghezza (trasversale)|Breite (quer)|Largura (transversal)|Szélesség (keresztben)|宽度（横向）|幅（横方向）|चौड़ाई (आड़ी)|Ширина (поперёк)|Ширина (впоперек)|العرض (بالعرض)
Hauteur au-dessus du sol|Height above ground|Altura sobre el suelo|Altezza sopra il terreno|Höhe über dem Boden|Altura acima do solo|Magasság a talaj felett|高出地面|地面からの高さ|ज़मीन से ऊँचाई|Высота над землёй|Висота над землею|الارتفاع فوق الأرض
Pas, d'axe en axe|Stride, centre to centre|Paso, de eje a eje|Passo, da asse ad asse|Schrittmaß, Achse zu Achse|Passo, de eixo a eixo|Lépésköz, tengelytől tengelyig|步距（中心距）|歩幅（芯々）|क़दम, केंद्र से केंद्र|Шаг, по осям|Крок, по осях|الخطوة، من محور إلى محور
Espace entre rangées|Gap between rows|Espacio entre hileras|Spazio tra le file|Abstand zwischen den Reihen|Espaço entre filas|Sorok közötti hézag|排间距|列の間隔|पंक्तियों के बीच की दूरी|Зазор между рядами|Проміжок між рядами|المسافة بين الصفوف
En quinconce|Staggered|Al tresbolillo|A quinconce|Versetzt|Em quincôncio|Eltolva|交错|千鳥|एकांतर|В шахматном порядке|У шаховому порядку|متخالفة
Alignées|Aligned|Alineadas|Allineate|Fluchtend|Alinhadas|Egy vonalban|对齐|整列|सीध में|В линию|У лінію|مصطفّة
Décalage alterné|Alternating offset|Desplazamiento alterno|Sfalsamento alternato|Wechselnder Versatz|Desvio alternado|Váltakozó eltolás|交替偏移|交互のずれ|बारी-बारी खिसकाव|Попеременное смещение|Почергове зміщення|إزاحة متناوبة
Variation de taille|Size variation|Variación de tamaño|Variazione di dimensione|Größenstreuung|Variação de tamanho|Méretszórás|尺寸变化|大きさのばらつき|आकार में भिन्नता|Разброс размеров|Розкид розмірів|تفاوت الحجم
Variation de diamètre|Diameter variation|Variación de diámetro|Variazione di diametro|Durchmesserstreuung|Variação de diâmetro|Átmérőszórás|直径变化|直径のばらつき|व्यास में भिन्नता|Разброс диаметра|Розкид діаметра|تفاوت القطر
Rotation au hasard|Random rotation|Giro al azar|Rotazione casuale|Zufällige Drehung|Rotação ao acaso|Véletlen elforgatás|随机旋转|ランダムな回転|यादृच्छिक घुमाव|Случайный поворот|Випадковий поворот|دوران عشوائي
Écart au hasard|Random sideways shift|Desvío al azar|Scarto casuale|Zufälliger Seitenversatz|Desvio ao acaso|Véletlen oldalkitérés|随机横移|ランダムな横ずれ|यादृच्छिक खिसकाव|Случайное смещение|Випадкове зміщення|انحراف عشوائي
Tirage|Random draw|Tirada|Sorteggio|Zufallswurf|Sorteio|Véletlen húzás|随机种子|乱数の引き直し|यादृच्छिक चयन|Вариант раскладки|Варіант розкладки|سحب عشوائي
Lit et bordures|Bed and edging|Lecho y bordes|Letto e bordi|Bettung und Einfassung|Leito e bordaduras|Ágyazat és szegély|垫层与边缘|下地と縁取り|आधार और किनारी|Основание и бордюры|Основа і бордюри|الفرشة والحواف
Lit sous les éléments|Bed under the pieces|Lecho bajo las piezas|Letto sotto gli elementi|Bettung unter den Elementen|Leito sob as peças|Ágyazat az elemek alatt|构件下垫层|部材の下地|टुकड़ों के नीचे का आधार|Основание под элементами|Основа під елементами|فرشة تحت القطع
Gravier|Gravel|Grava|Ghiaia|Kies|Gravilha|Kavics|碎石|砂利|बजरी|Гравий|Гравій|حصى
Sable stabilisé|Stabilised sand|Arena estabilizada|Sabbia stabilizzata|Stabilisierter Sand|Areia estabilizada|Stabilizált homok|稳定砂|安定処理砂|स्थिरीकृत रेत|Стабилизированный песок|Стабілізований пісок|رمل مثبت
Écorces|Bark mulch|Cortezas|Cortecce|Rindenmulch|Cascas|Fakéreg|树皮覆盖|バークチップ|छाल की परत|Кора|Кора|لحاء
Largeur de l'allée|Path width|Anchura del sendero|Larghezza del vialetto|Wegbreite|Largura do caminho|Út szélessége|小路宽度|小道の幅|पगडंडी की चौड़ाई|Ширина дорожки|Ширина доріжки|عرض الممر
Bordures|Edging|Bordes|Bordi|Einfassung|Bordaduras|Szegély|边缘|縁取り|किनारी|Бордюры|Бордюри|الحواف
Hauteur des bordures|Edging height|Altura de los bordes|Altezza dei bordi|Höhe der Einfassung|Altura das bordaduras|Szegély magassága|边缘高度|縁取りの高さ|किनारी की ऊँचाई|Высота бордюров|Висота бордюрів|ارتفاع الحواف
Balisage|Path lighting|Balizado|Segnapasso|Wegbeleuchtung|Balizagem|Útvilágítás|路径照明|足元灯|पथ-प्रकाश|Подсветка дорожки|Підсвічування доріжки|إنارة الممر
Bornes lumineuses|Bollard lights|Balizas luminosas|Paletti luminosi|Pollerleuchten|Balizadores luminosos|Világító oszlopok|草坪灯柱|ボラード灯|बोलार्ड लाइट|Светильники-столбики|Світильники-стовпчики|أعمدة إنارة قصيرة
Un côté|One side|Un lado|Un lato|Eine Seite|Um lado|Egy oldal|单侧|片側|एक ओर|Одна сторона|Один бік|جانب واحد
Espacement des bornes|Bollard spacing|Separación de las balizas|Interasse dei paletti|Abstand der Poller|Espaçamento dos balizadores|Oszlopok távolsága|灯柱间距|ボラードの間隔|बोलार्ड के बीच दूरी|Шаг столбиков|Крок стовпчиків|المسافة بين الأعمدة
Hauteur des bornes|Bollard height|Altura de las balizas|Altezza dei paletti|Höhe der Poller|Altura dos balizadores|Oszlopok magassága|灯柱高度|ボラードの高さ|बोलार्ड की ऊँचाई|Высота столбиков|Висота стовпчиків|ارتفاع الأعمدة
Amplitude|Amplitude|Amplitud|Ampiezza|Ausschlag|Amplitude|Kitérés|振幅|振れ幅|आयाम|Амплитуда|Амплітуда|السعة
Ondulations|Waves|Ondulaciones|Ondulazioni|Wellen|Ondulações|Hullámok|波数|うねりの数|लहरें|Волны|Хвилі|التموجات
Premier côté|First side|Primer lado|Primo lato|Erste Seite|Primeiro lado|Első oldal|第一边|第一辺|पहली भुजा|Первая сторона|Перша сторона|الضلع الأول
Second côté|Second side|Segundo lado|Secondo lato|Zweite Seite|Segundo lado|Második oldal|第二边|第二辺|दूसरी भुजा|Вторая сторона|Друга сторона|الضلع الثاني
Longueur des branches|Leg length|Longitud de los brazos|Lunghezza dei bracci|Schenkellänge|Comprimento dos braços|Szárak hossza|两臂长度|両腕の長さ|भुजाओं की लंबाई|Длина ветвей|Довжина гілок|طول الذراعين
Écartement|Spacing|Separación|Scartamento|Abstand|Afastamento|Távolság|间距|間隔|दूरी|Расстояние|Відстань|التباعد
Longueur du bâtiment|Building length|Longitud del edificio|Lunghezza dell'edificio|Gebäudelänge|Comprimento do edifício|Épület hossza|建筑长度|建物の長さ|भवन की लंबाई|Длина здания|Довжина будівлі|طول المبنى
Largeur du bâtiment|Building width|Anchura del edificio|Larghezza dell'edificio|Gebäudebreite|Largura do edifício|Épület szélessége|建筑宽度|建物の幅|भवन की चौड़ाई|Ширина здания|Ширина будівлі|عرض المبنى
Distance au bâtiment|Distance from building|Distancia al edificio|Distanza dall'edificio|Abstand zum Gebäude|Distância ao edifício|Távolság az épülettől|与建筑的距离|建物からの距離|भवन से दूरी|Расстояние до здания|Відстань до будівлі|المسافة عن المبنى
Côtés longés|Sides followed|Lados recorridos|Lati seguiti|Begleitete Seiten|Lados percorridos|Követett oldalak|沿行的边|沿う辺|साथ चलने वाली भुजाएँ|Огибаемые стороны|Сторони обходу|الجوانب المحاذية
Tour complet|All the way round|Vuelta completa|Giro completo|Ganz herum|Volta completa|Teljes kör|整圈|一周|पूरा चक्कर|Полный обход|Повний обхід|دورة كاملة
Trois côtés|Three sides|Tres lados|Tre lati|Drei Seiten|Três lados|Három oldal|三边|三辺|तीन ओर|Три стороны|Три сторони|ثلاثة جوانب
Points du tracé|Path points|Puntos del trazado|Punti del tracciato|Punkte des Verlaufs|Pontos do traçado|Nyomvonal pontjai|路线点|経路の点|मार्ग के बिंदु|Точки трассы|Точки траси|نقاط المسار
Points « x,z » (cm) séparés par des espaces.|Points “x,z” (cm) separated by spaces.|Puntos «x,z» (cm) separados por espacios.|Punti «x,z» (cm) separati da spazi.|Punkte „x,z“ (cm), durch Leerzeichen getrennt.|Pontos «x,z» (cm) separados por espaços.|„x,z” pontok (cm), szóközzel elválasztva.|以空格分隔的“x,z”点（cm）。|「x,z」の点（cm）を空白で区切ります。|“x,z” बिंदु (cm), रिक्त स्थान से अलग।|Точки «x,z» (см) через пробел.|Точки «x,z» (см) через пробіл.|نقاط «x,z» (سم) تفصل بينها مسافات.
Passage par les points|Through the points|Paso por los puntos|Passaggio per i punti|Verlauf durch die Punkte|Passagem pelos pontos|Áthaladás a pontokon|经过各点的方式|点の通り方|बिंदुओं से गुज़रना|Прохождение через точки|Проходження через точки|المرور بالنقاط
En courbe|Curved|En curva|In curva|Als Kurve|Em curva|Ívesen|曲线|曲線|वक्र|Кривой|Кривою|منحنٍ
En segments|Straight segments|En segmentos|A segmenti|In Geraden|Em segmentos|Szakaszokkal|折线|折れ線|खंडों में|Отрезками|Відрізками|قطع مستقيمة
Extrémités|Ends|Extremos|Estremità|Enden|Extremidades|Végek|端点|端部|सिरे|Концы|Кінці|الطرفان
Chemin ouvert|Open path|Camino abierto|Percorso aperto|Offener Weg|Caminho aberto|Nyitott út|开放路径|開いた経路|खुला मार्ग|Открытый путь|Відкритий шлях|مسار مفتوح
Boucle fermée|Closed loop|Circuito cerrado|Anello chiuso|Geschlossene Schleife|Circuito fechado|Zárt hurok|闭合环路|閉じた輪|बंद घेरा|Замкнутая петля|Замкнена петля|حلقة مغلقة
Taille des pierres|Stone size|Tamaño de las piedras|Dimensione delle pietre|Steingröße|Tamanho das pedras|Kövek mérete|石块尺寸|石の大きさ|पत्थरों का आकार|Размер камней|Розмір каменів|حجم الأحجار
Joint|Joint|Junta|Fuga|Fuge|Junta|Fuga|缝宽|目地|जोड़|Шов|Шов|الفاصل
Joints décalés|Staggered joints|Juntas desplazadas|Fughe sfalsate|Versetzte Fugen|Juntas desencontradas|Eltolt fugák|错缝|破れ目地|खिसके हुए जोड़|Швы вразбежку|Шви врозбіжку|فواصل متخالفة
Joints alignés|Aligned joints|Juntas alineadas|Fughe allineate|Durchgehende Fugen|Juntas alinhadas|Egyenes fugák|通缝|通し目地|सीधे जोड़|Швы в линию|Шви в лінію|فواصل مصطفّة
`;
function pose() { try { const o = typeof I18N_ORDER7 !== 'undefined' ? I18N_ORDER7 : ['en', 'es', 'it', 'de', 'pt', 'hu', 'zh', 'ja', 'hi', 'ru', 'uk', 'ar']; for (const l of TR.trim().split('\n')) { const t = l.split('|'), fr = t.shift(); t.forEach((x, i) => { const g = o[i]; if (!g || !x) return; I18N[g] = I18N[g] || {}; if (I18N[g][fr] === undefined) I18N[g][fr] = x; }); } } catch (e) { console.warn('[pas japonais] traductions', e); } }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pose); else pose(); addEventListener('load', pose);
window.BPO_pasjapLangues = { TR, pose };
})();
