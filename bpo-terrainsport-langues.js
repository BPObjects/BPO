/* BPO — traductions des terrains de sport (bpo-terrainsport.js). Ordre : en es it de pt hu zh ja hi ru uk ar. Ne remplace jamais une traduction existante. */
(function () {
'use strict';
if (typeof window === 'undefined' || window.BPO_tsportLangues) return;
const TR = `
Terrain de sport|Sports field|Terreno deportivo|Campo sportivo|Sportplatz|Campo desportivo|Sportpálya|运动场地|スポーツフィールド|खेल का मैदान|Спортивная площадка|Спортивний майданчик|ملعب رياضي
Football|Football|Fútbol|Calcio|Fußball|Futebol|Labdarúgás|足球|サッカー|फुटबॉल|Футбол|Футбол|كرة القدم
Terrain de football|Football pitch|Campo de fútbol|Campo da calcio|Fußballplatz|Campo de futebol|Labdarúgópálya|足球场|サッカー場|फुटबॉल मैदान|Футбольное поле|Футбольне поле|ملعب كرة القدم
Football à 8|8-a-side football|Fútbol 8|Calcio a 8|8er-Fußball|Futebol de 8|8 fős labdarúgás|八人制足球|8人制サッカー|8-ए-साइड फुटबॉल|Футбол 8×8|Футбол 8×8|كرة القدم الثمانية
Terrain de football à 8|8-a-side football pitch|Campo de fútbol 8|Campo da calcio a 8|8er-Fußballplatz|Campo de futebol de 8|8 fős labdarúgópálya|八人制足球场|8人制サッカー場|8-ए-साइड फुटबॉल मैदान|Поле для футбола 8×8|Поле для футболу 8×8|ملعب كرة القدم الثمانية
Football à 5|5-a-side football|Fútbol 5|Calcio a 5|5er-Fußball|Futebol de 5|5 fős labdarúgás|五人制足球|5人制サッカー|5-ए-साइड फुटबॉल|Футбол 5×5|Футбол 5×5|كرة القدم الخماسية
Terrain de football à 5|5-a-side football pitch|Campo de fútbol 5|Campo da calcio a 5|5er-Fußballplatz|Campo de futebol de 5|5 fős labdarúgópálya|五人制足球场|5人制サッカー場|5-ए-साइड फुटबॉल मैदान|Поле для футбола 5×5|Поле для футболу 5×5|ملعب كرة القدم الخماسية
Futsal|Futsal|Fútbol sala|Futsal|Futsal|Futsal|Futsal|室内五人制足球|フットサル|फुटसल|Футзал|Футзал|كرة الصالات
Terrain de futsal|Futsal court|Pista de fútbol sala|Campo da futsal|Futsalfeld|Campo de futsal|Futsalpálya|室内五人制足球场|フットサルコート|फुटसल कोर्ट|Площадка для футзала|Майданчик для футзалу|ملعب كرة الصالات
Handball|Handball|Balonmano|Pallamano|Handball|Andebol|Kézilabda|手球|ハンドボール|हैंडबॉल|Гандбол|Гандбол|كرة اليد
Terrain de handball|Handball court|Pista de balonmano|Campo da pallamano|Handballfeld|Campo de andebol|Kézilabdapálya|手球场|ハンドボールコート|हैंडबॉल कोर्ट|Гандбольная площадка|Гандбольний майданчик|ملعب كرة اليد
Basket-ball|Basketball|Baloncesto|Pallacanestro|Basketball|Basquetebol|Kosárlabda|篮球|バスケットボール|बास्केटबॉल|Баскетбол|Баскетбол|كرة السلة
Terrain de basket|Basketball court|Pista de baloncesto|Campo da basket|Basketballfeld|Campo de basquetebol|Kosárlabdapálya|篮球场|バスケットボールコート|बास्केटबॉल कोर्ट|Баскетбольная площадка|Баскетбольний майданчик|ملعب كرة السلة
Basket 3×3|3×3 basketball|Baloncesto 3×3|Basket 3×3|3×3-Basketball|Basquetebol 3×3|3×3 kosárlabda|3×3篮球|3×3バスケットボール|3×3 बास्केटबॉल|Баскетбол 3×3|Баскетбол 3×3|كرة السلة 3×3
Terrain de basket 3×3|3×3 basketball court|Pista de baloncesto 3×3|Campo da basket 3×3|3×3-Basketballfeld|Campo de basquetebol 3×3|3×3 kosárlabdapálya|3×3篮球场|3×3バスケットボールコート|3×3 बास्केटबॉल कोर्ट|Площадка для баскетбола 3×3|Майданчик для баскетболу 3×3|ملعب كرة السلة 3×3
Volley-ball|Volleyball|Voleibol|Pallavolo|Volleyball|Voleibol|Röplabda|排球|バレーボール|वॉलीबॉल|Волейбол|Волейбол|الكرة الطائرة
Terrain de volley|Volleyball court|Pista de voleibol|Campo da pallavolo|Volleyballfeld|Campo de voleibol|Röplabdapálya|排球场|バレーボールコート|वॉलीबॉल कोर्ट|Волейбольная площадка|Волейбольний майданчик|ملعب الكرة الطائرة
Beach-volley|Beach volleyball|Vóley playa|Beach volley|Beachvolleyball|Voleibol de praia|Strandröplabda|沙滩排球|ビーチバレーボール|बीच वॉलीबॉल|Пляжный волейбол|Пляжний волейбол|الكرة الطائرة الشاطئية
Terrain de beach-volley|Beach volleyball court|Pista de vóley playa|Campo da beach volley|Beachvolleyballfeld|Campo de voleibol de praia|Strandröplabda-pálya|沙滩排球场|ビーチバレーコート|बीच वॉलीबॉल कोर्ट|Площадка для пляжного волейбола|Майданчик для пляжного волейболу|ملعب الكرة الطائرة الشاطئية
Beach soccer|Beach soccer|Fútbol playa|Beach soccer|Beachsoccer|Futebol de praia|Strandlabdarúgás|沙滩足球|ビーチサッカー|बीच सॉकर|Пляжный футбол|Пляжний футбол|كرة القدم الشاطئية
Terrain de beach soccer|Beach soccer pitch|Campo de fútbol playa|Campo da beach soccer|Beachsoccerfeld|Campo de futebol de praia|Strandlabdarúgó-pálya|沙滩足球场|ビーチサッカーコート|बीच सॉकर मैदान|Поле для пляжного футбола|Поле для пляжного футболу|ملعب كرة القدم الشاطئية
Tennis|Tennis|Tenis|Tennis|Tennis|Ténis|Tenisz|网球|テニス|टेनिस|Теннис|Теніс|التنس
Court de tennis|Tennis court|Pista de tenis|Campo da tennis|Tennisplatz|Campo de ténis|Teniszpálya|网球场|テニスコート|टेनिस कोर्ट|Теннисный корт|Тенісний корт|ملعب التنس
Padel|Padel|Pádel|Padel|Padel|Padel|Padel|板式网球|パデル|पैडल|Падел|Падел|البادل
Court de padel|Padel court|Pista de pádel|Campo da padel|Padelplatz|Campo de padel|Padelpálya|板式网球场|パデルコート|पैडल कोर्ट|Падел-корт|Падел-корт|ملعب البادل
Pickleball|Pickleball|Pickleball|Pickleball|Pickleball|Pickleball|Pickleball|匹克球|ピックルボール|पिकलबॉल|Пиклбол|Піклбол|البيكل بول
Terrain de pickleball|Pickleball court|Pista de pickleball|Campo da pickleball|Pickleballfeld|Campo de pickleball|Pickleballpálya|匹克球场|ピックルボールコート|पिकलबॉल कोर्ट|Корт для пиклбола|Корт для піклболу|ملعب البيكل بول
Badminton|Badminton|Bádminton|Badminton|Badminton|Badminton|Tollaslabda|羽毛球|バドミントン|बैडमिंटन|Бадминтон|Бадмінтон|الريشة الطائرة
Terrain de badminton|Badminton court|Pista de bádminton|Campo da badminton|Badmintonfeld|Campo de badminton|Tollaslabdapálya|羽毛球场|バドミントンコート|बैडमिंटन कोर्ट|Бадминтонный корт|Бадмінтонний корт|ملعب الريشة الطائرة
Rugby|Rugby|Rugby|Rugby|Rugby|Râguebi|Rögbi|英式橄榄球|ラグビー|रग्बी|Регби|Регбі|الرغبي
Terrain de rugby|Rugby pitch|Campo de rugby|Campo da rugby|Rugbyfeld|Campo de râguebi|Rögbipálya|英式橄榄球场|ラグビー場|रग्बी मैदान|Регбийное поле|Регбійне поле|ملعب الرغبي
Football américain|American football|Fútbol americano|Football americano|American Football|Futebol americano|Amerikai futball|美式橄榄球|アメリカンフットボール|अमेरिकी फुटबॉल|Американский футбол|Американський футбол|كرة القدم الأمريكية
Terrain de football américain|American football field|Campo de fútbol americano|Campo da football americano|American-Football-Feld|Campo de futebol americano|Amerikaifutball-pálya|美式橄榄球场|アメリカンフットボール場|अमेरिकी फुटबॉल मैदान|Поле для американского футбола|Поле для американського футболу|ملعب كرة القدم الأمريكية
Hockey sur gazon|Field hockey|Hockey sobre hierba|Hockey su prato|Feldhockey|Hóquei em campo|Gyeplabda|曲棍球|フィールドホッケー|फील्ड हॉकी|Хоккей на траве|Хокей на траві|هوكي الميدان
Terrain de hockey sur gazon|Field hockey pitch|Campo de hockey sobre hierba|Campo da hockey su prato|Feldhockeyplatz|Campo de hóquei em campo|Gyeplabdapálya|曲棍球场|フィールドホッケー場|फील्ड हॉकी मैदान|Поле для хоккея на траве|Поле для хокею на траві|ملعب هوكي الميدان
Hockey sur glace|Ice hockey|Hockey sobre hielo|Hockey su ghiaccio|Eishockey|Hóquei no gelo|Jégkorong|冰球|アイスホッケー|आइस हॉकी|Хоккей с шайбой|Хокей із шайбою|هوكي الجليد
Patinoire de hockey|Ice hockey rink|Pista de hockey sobre hielo|Pista da hockey su ghiaccio|Eishockeyfeld|Rinque de hóquei no gelo|Jégkorongpálya|冰球场|アイスホッケーリンク|आइस हॉकी रिंक|Хоккейная площадка|Хокейний майданчик|حلبة هوكي الجليد
Baseball|Baseball|Béisbol|Baseball|Baseball|Basebol|Baseball|棒球|野球|बेसबॉल|Бейсбол|Бейсбол|البيسبول
Terrain de baseball|Baseball field|Campo de béisbol|Campo da baseball|Baseballfeld|Campo de basebol|Baseballpálya|棒球场|野球場|बेसबॉल मैदान|Бейсбольное поле|Бейсбольне поле|ملعب البيسبول
Softball|Softball|Sóftbol|Softball|Softball|Softbol|Softball|垒球|ソフトボール|सॉफ्टबॉल|Софтбол|Софтбол|السوفتبول
Terrain de softball|Softball field|Campo de sóftbol|Campo da softball|Softballfeld|Campo de softbol|Softballpálya|垒球场|ソフトボール場|सॉफ्टबॉल मैदान|Софтбольное поле|Софтбольне поле|ملعب السوفتبول
Athlétisme|Athletics|Atletismo|Atletica|Leichtathletik|Atletismo|Atlétika|田径|陸上競技|एथलेटिक्स|Лёгкая атлетика|Легка атлетика|ألعاب القوى
Piste d'athlétisme|Running track|Pista de atletismo|Pista di atletica|Laufbahn|Pista de atletismo|Futópálya|田径跑道|陸上トラック|एथलेटिक्स ट्रैक|Легкоатлетическая дорожка|Легкоатлетична доріжка|مضمار ألعاب القوى
Pétanque|Petanque|Petanca|Pétanque|Pétanque|Petanca|Pétanque|法式滚球|ペタンク|पेटांक|Петанк|Петанк|البيتانك
Boulodrome|Petanque court|Pista de petanca|Campo da pétanque|Bouleplatz|Campo de petanca|Pétanque-pálya|法式滚球场|ペタンクコート|पेटांक कोर्ट|Площадка для петанка|Майданчик для петанку|ملعب البيتانك
Multisport|Multi-sport|Multideporte|Polivalente|Multisport|Multidesporto|Többfunkciós|多功能运动|マルチスポーツ|मल्टीस्पोर्ट|Мультиспорт|Мультиспорт|متعدد الرياضات
Terrain multisport|Multi-sport court|Pista polideportiva|Campo polivalente|Multisportfeld|Campo polidesportivo|Többfunkciós sportpálya|多功能运动场|マルチスポーツコート|मल्टीस्पोर्ट कोर्ट|Универсальная спортивная площадка|Універсальний спортивний майданчик|ملعب متعدد الرياضات
Netball|Netball|Netball|Netball|Netball|Netball|Netball|无挡板篮球|ネットボール|नेटबॉल|Нетбол|Нетбол|كرة الشبكة
Terrain de netball|Netball court|Pista de netball|Campo da netball|Netballfeld|Campo de netball|Netballpálya|无挡板篮球场|ネットボールコート|नेटबॉल कोर्ट|Площадка для нетбола|Майданчик для нетболу|ملعب كرة الشبكة
Cricket|Cricket|Críquet|Cricket|Cricket|Críquete|Krikett|板球|クリケット|क्रिकेट|Крикет|Крикет|الكريكيت
Terrain de cricket|Cricket ground|Campo de críquet|Campo da cricket|Cricketfeld|Campo de críquete|Krikettpálya|板球场|クリケット場|क्रिकेट मैदान|Поле для крикета|Поле для крикету|ملعب الكريكيت
Ultimate|Ultimate|Ultimate|Ultimate|Ultimate|Ultimate|Ultimate|极限飞盘|アルティメット|अल्टीमेट|Алтимат|Алтимат|الألتيمت
Terrain d'ultimate|Ultimate field|Campo de ultimate|Campo da ultimate|Ultimate-Feld|Campo de ultimate|Ultimate-pálya|极限飞盘场|アルティメットフィールド|अल्टीमेट मैदान|Поле для алтимата|Поле для алтимату|ملعب الألتيمت
Aire de jeu {0} × {1} m · emprise {2} × {3} m · {4} m de lignes · {5} m de clôture|Playing area {0} × {1} m · footprint {2} × {3} m · {4} m of lines · {5} m of fencing|Área de juego {0} × {1} m · ocupación {2} × {3} m · {4} m de líneas · {5} m de valla|Area di gioco {0} × {1} m · ingombro {2} × {3} m · {4} m di linee · {5} m di recinzione|Spielfläche {0} × {1} m · Grundfläche {2} × {3} m · {4} m Linien · {5} m Zaun|Área de jogo {0} × {1} m · implantação {2} × {3} m · {4} m de linhas · {5} m de vedação|Játéktér {0} × {1} m · alapterület {2} × {3} m · {4} m vonal · {5} m kerítés|比赛区域 {0} × {1} m · 占地 {2} × {3} m · 标线 {4} m · 围栏 {5} m|プレーエリア {0} × {1} m · 占有範囲 {2} × {3} m · ライン {4} m · フェンス {5} m|खेल क्षेत्र {0} × {1} m · कुल क्षेत्र {2} × {3} m · {4} m रेखाएँ · {5} m बाड़|Игровая зона {0} × {1} m · габариты {2} × {3} m · {4} m линий · {5} m ограждения|Ігрова зона {0} × {1} m · габарити {2} × {3} m · {4} m ліній · {5} m огорожі|منطقة اللعب {0} × {1} m · المساحة الكلية {2} × {3} m · {4} m من الخطوط · {5} m من السياج
Aire de jeu {0} × {1} m · emprise {2} × {3} m · {4} m de lignes|Playing area {0} × {1} m · footprint {2} × {3} m · {4} m of lines|Área de juego {0} × {1} m · ocupación {2} × {3} m · {4} m de líneas|Area di gioco {0} × {1} m · ingombro {2} × {3} m · {4} m di linee|Spielfläche {0} × {1} m · Grundfläche {2} × {3} m · {4} m Linien|Área de jogo {0} × {1} m · implantação {2} × {3} m · {4} m de linhas|Játéktér {0} × {1} m · alapterület {2} × {3} m · {4} m vonal|比赛区域 {0} × {1} m · 占地 {2} × {3} m · 标线 {4} m|プレーエリア {0} × {1} m · 占有範囲 {2} × {3} m · ライン {4} m|खेल क्षेत्र {0} × {1} m · कुल क्षेत्र {2} × {3} m · {4} m रेखाएँ|Игровая зона {0} × {1} m · габариты {2} × {3} m · {4} m линий|Ігрова зона {0} × {1} m · габарити {2} × {3} m · {4} m ліній|منطقة اللعب {0} × {1} m · المساحة الكلية {2} × {3} m · {4} m من الخطوط
Sport|Sport|Deporte|Sport|Sportart|Desporto|Sportág|运动项目|競技|खेल|Вид спорта|Вид спорту|الرياضة
Dimensions|Dimensions|Dimensiones|Dimensioni|Abmessungen|Dimensões|Méretek|尺寸|寸法|आयाम|Размеры|Розміри|الأبعاد
Longueur des lignes droites|Length of the straights|Longitud de las rectas|Lunghezza dei rettilinei|Länge der Geraden|Comprimento das retas|Az egyenesek hossza|直道长度|直線部の長さ|सीधे हिस्सों की लंबाई|Длина прямых|Довжина прямих|طول المقاطع المستقيمة
Distance du marbre à la clôture|Distance from home plate to fence|Distancia del home a la valla|Distanza da casa base alla recinzione|Abstand von der Home Plate zum Zaun|Distância da base principal à vedação|Távolság a hazai bázistól a kerítésig|本垒到围栏的距离|本塁からフェンスまでの距離|होम प्लेट से बाड़ तक की दूरी|Расстояние от дома до ограждения|Відстань від дому до огорожі|المسافة من القاعدة الرئيسية إلى السياج
Profondeur|Depth|Profundidad|Profondità|Tiefe|Profundidade|Mélység|进深|奥行き|गहराई|Глубина|Глибина|العمق
Longueur de l'aire de jeu|Playing area length|Longitud del área de juego|Lunghezza dell'area di gioco|Länge der Spielfläche|Comprimento da área de jogo|A játéktér hossza|比赛区域长度|プレーエリアの長さ|खेल क्षेत्र की लंबाई|Длина игровой зоны|Довжина ігрової зони|طول منطقة اللعب
Largeur entre les lignes droites|Width between the straights|Anchura entre las rectas|Larghezza tra i rettilinei|Breite zwischen den Geraden|Largura entre as retas|Az egyenesek közötti szélesség|直道间宽度|直線部間の幅|सीधे हिस्सों के बीच की चौड़ाई|Ширина между прямыми|Ширина між прямими|العرض بين المقاطع المستقيمة
Largeur d'une piste|Width of one playing lane|Anchura de una pista|Larghezza di un campo|Breite einer Bahn|Largura de uma pista|Egy pálya szélessége|单条场地宽度|1面の幅|एक पट्टी की चौड़ाई|Ширина одной дорожки|Ширина однієї доріжки|عرض المسار الواحد
Largeur de l'aire de jeu|Playing area width|Anchura del área de juego|Larghezza dell'area di gioco|Breite der Spielfläche|Largura da área de jogo|A játéktér szélessége|比赛区域宽度|プレーエリアの幅|खेल क्षेत्र की चौड़ाई|Ширина игровой зоны|Ширина ігрової зони|عرض منطقة اللعب
Couloirs|Lanes|Calles|Corsie|Bahnen|Corredores|Sávok|分道|レーン|लेन|Дорожки|Доріжки|الحارات
Au centre de la piste|At the centre of the track|En el centro de la pista|Al centro della pista|In der Mitte der Laufbahn|No centro da pista|A futópálya közepén|跑道中央|トラックの中央|ट्रैक के बीच में|В центре дорожки|У центрі доріжки|في وسط المضمار
Pelouse|Grass|Césped|Prato|Rasen|Relvado|Gyep|草坪|芝生|घास|Газон|Газон|عشب
Pistes côte à côte|Playing lanes side by side|Pistas contiguas|Campi affiancati|Bahnen nebeneinander|Pistas lado a lado|Pályák egymás mellett|并排场地|並列する面|अगल-बगल पट्टियाँ|Дорожки рядом|Доріжки поруч|مسارات متجاورة
Profondeur des en-buts|In-goal depth|Profundidad de las zonas de marca|Profondità delle aree di meta|Tiefe der Malfelder|Profundidade das áreas de ensaio|A célterületek mélysége|得分区进深|インゴールの奥行き|इन-गोल क्षेत्रों की गहराई|Глубина зачётных зон|Глибина залікових зон|عمق مناطق الهدف
Dégagement autour|Run-off all around|Zona libre alrededor|Fascia di rispetto intorno|Sicherheitsabstand ringsum|Zona livre em redor|Szabad sáv körben|四周缓冲区|周囲のフリーゾーン|चारों ओर खाली क्षेत्र|Свободная зона вокруг|Вільна зона навколо|المنطقة الحرة المحيطة
Dégagement derrière la clôture|Run-off behind the fence|Zona libre detrás de la valla|Fascia di rispetto dietro la recinzione|Freiraum hinter dem Zaun|Zona livre atrás da vedação|Szabad sáv a kerítés mögött|围栏后缓冲区|フェンス後方のフリーゾーン|बाड़ के पीछे खाली क्षेत्र|Свободная зона за ограждением|Вільна зона за огорожею|المنطقة الحرة خلف السياج
Dégagement derrière les lignes de fond|Run-off behind the end lines|Zona libre detrás de las líneas de fondo|Fascia di rispetto dietro le linee di fondo|Sicherheitsabstand hinter den Grundlinien|Zona livre atrás das linhas de fundo|Szabad sáv az alapvonalak mögött|底线后缓冲区|エンドライン後方のフリーゾーン|अंतिम रेखाओं के पीछे खाली क्षेत्र|Свободная зона за лицевыми линиями|Вільна зона за лицьовими лініями|المنطقة الحرة خلف خطوط النهاية
Dégagement derrière le marbre|Run-off behind home plate|Zona libre detrás del home|Fascia di rispetto dietro casa base|Freiraum hinter der Home Plate|Zona livre atrás da base principal|Szabad sáv a hazai bázis mögött|本垒后缓冲区|本塁後方のフリーゾーン|होम प्लेट के पीछे खाली क्षेत्र|Свободная зона за домом|Вільна зона за домом|المنطقة الحرة خلف القاعدة الرئيسية
Dégagement sur les côtés|Run-off at the sides|Zona libre en los laterales|Fascia di rispetto ai lati|Sicherheitsabstand an den Seiten|Zona livre nas laterais|Szabad sáv oldalt|两侧缓冲区|側方のフリーゾーン|किनारों पर खाली क्षेत्र|Свободная зона по бокам|Вільна зона з боків|المنطقة الحرة على الجانبين
Rayon des angles|Corner radius|Radio de las esquinas|Raggio degli angoli|Eckenradius|Raio dos cantos|Sarkok sugara|转角半径|コーナー半径|कोनों की त्रिज्या|Радиус углов|Радіус кутів|نصف قطر الزوايا
Épaisseur au-dessus du sol|Thickness above ground|Espesor sobre el suelo|Spessore sopra il suolo|Dicke über dem Boden|Espessura acima do solo|Vastagság a talaj felett|高出地面的厚度|地面からの厚さ|ज़मीन के ऊपर मोटाई|Толщина над землёй|Товщина над землею|السماكة فوق الأرض
Revêtement et couleurs|Surface and colours|Pavimento y colores|Pavimentazione e colori|Belag und Farben|Piso e cores|Burkolat és színek|面层与颜色|サーフェスと色|सतह और रंग|Покрытие и цвета|Покриття та кольори|السطح والألوان
Revêtement|Surface|Pavimento|Pavimentazione|Belag|Piso|Burkolat|面层|サーフェス|सतह|Покрытие|Покриття|السطح
Ambiance de couleurs|Colour scheme|Combinación de colores|Combinazione di colori|Farbschema|Esquema de cores|Színséma|配色方案|配色|रंग योजना|Цветовая схема|Колірна схема|نظام الألوان
Aspect de l'aire de jeu|Playing area appearance|Aspecto del área de juego|Aspetto dell'area di gioco|Aussehen der Spielfläche|Aspeto da área de jogo|A játéktér megjelenése|比赛区域外观|プレーエリアの外観|खेल क्षेत्र का रूप|Вид игровой зоны|Вигляд ігрової зони|مظهر منطقة اللعب
Couleur unie|Solid colour|Color liso|Tinta unita|Einfarbig|Cor lisa|Egyszínű|纯色|単色|एक रंग|Однотонный цвет|Однотонний колір|لون موحد
Matière photo|Photo texture|Textura fotográfica|Texture fotografica|Fototextur|Textura fotográfica|Fotótextúra|照片材质|写真テクスチャ|फोटो टेक्सचर|Фототекстура|Фототекстура|خامة فوتوغرافية
Couleur de l'aire de jeu|Playing area colour|Color del área de juego|Colore dell'area di gioco|Farbe der Spielfläche|Cor da área de jogo|A játéktér színe|比赛区域颜色|プレーエリアの色|खेल क्षेत्र का रंग|Цвет игровой зоны|Колір ігрової зони|لون منطقة اللعب
Couleur des zones|Zone colour|Color de las zonas|Colore delle zone|Farbe der Zonen|Cor das zonas|A zónák színe|区域颜色|ゾーンの色|ज़ोन का रंग|Цвет зон|Колір зон|لون المناطق
Couleur des dégagements|Run-off colour|Color de las zonas libres|Colore delle fasce di rispetto|Farbe der Sicherheitszonen|Cor das zonas livres|A szabad sávok színe|缓冲区颜色|フリーゾーンの色|खाली क्षेत्र का रंग|Цвет свободных зон|Колір вільних зон|لون المناطق الحرة
Tonte|Mowing pattern|Patrón de siega|Motivo di taglio|Mähmuster|Padrão de corte|Nyírási minta|修剪图案|芝刈り模様|घास कटाई का पैटर्न|Рисунок стрижки|Візерунок стрижки|نمط القص
Unie|Plain|Uniforme|Uniforme|Einheitlich|Uniforme|Egyenletes|均匀|無地|सादा|Ровная|Рівна|موحد
En bandes|Striped|En franjas|A strisce|Gestreift|Em faixas|Csíkos|条纹|ストライプ|धारीदार|Полосами|Смугами|مخطط
En damier|Checkerboard|En damero|A scacchiera|Schachbrett|Em xadrez|Sakktáblás|棋盘格|市松模様|चेकरबोर्ड|Шахматная|Шахова|مربعات شطرنجية
Largeur des bandes de tonte|Mowing stripe width|Anchura de las franjas de siega|Larghezza delle strisce di taglio|Breite der Mähstreifen|Largura das faixas de corte|A nyírási csíkok szélessége|修剪条纹宽度|芝刈りストライプの幅|कटाई की धारियों की चौड़ाई|Ширина полос стрижки|Ширина смуг стрижки|عرض أشرطة القص
Lignes|Lines|Líneas|Linee|Linien|Linhas|Vonalak|标线|ライン|रेखाएँ|Линии|Лінії|الخطوط
Largeur des lignes|Line width|Anchura de las líneas|Larghezza delle linee|Linienbreite|Largura das linhas|Vonalszélesség|标线宽度|ライン幅|रेखाओं की चौड़ाई|Ширина линий|Ширина ліній|عرض الخطوط
Couleur des lignes|Line colour|Color de las líneas|Colore delle linee|Linienfarbe|Cor das linhas|Vonalszín|标线颜色|ラインの色|रेखाओं का रंग|Цвет линий|Колір ліній|لون الخطوط
Couleur des secondes lignes|Secondary line colour|Color de las líneas secundarias|Colore delle linee secondarie|Farbe der Zweitlinien|Cor das linhas secundárias|A másodlagos vonalak színe|第二标线颜色|第2ラインの色|दूसरी रेखाओं का रंग|Цвет вторых линий|Колір других ліній|لون الخطوط الثانوية
Couleur des fanions|Corner flag colour|Color de los banderines|Colore delle bandierine|Farbe der Eckfahnen|Cor das bandeirolas|A szögletzászlók színe|角旗颜色|コーナーフラッグの色|कॉर्नर झंडियों का रंग|Цвет угловых флажков|Колір кутових прапорців|لون الرايات الركنية
Équipements|Equipment|Equipamiento|Attrezzature|Ausstattung|Equipamentos|Felszerelés|器材|設備|उपकरण|Оборудование|Обладнання|التجهيزات
Buts, filets, paniers, poteaux|Goals, nets, hoops, posts|Porterías, redes, canastas, postes|Porte, reti, canestri, pali|Tore, Netze, Körbe, Pfosten|Balizas, redes, cestos, postes|Kapuk, hálók, kosarak, oszlopok|球门、球网、篮架、立柱|ゴール、ネット、バスケット、ポスト|गोल, जाल, बास्केट, खंभे|Ворота, сетки, кольца, стойки|Ворота, сітки, кільця, стійки|المرامي والشباك والسلال والقوائم
Avec|With|Con|Con|Mit|Com|Van|有|あり|सहित|Есть|Є|مع
Sans|None|Sin|Senza|Ohne|Sem|Nincs|无|なし|बिना|Нет|Немає|بدون
Hauteur du filet (0 : réglementaire)|Net height (0: regulation)|Altura de la red (0: reglamentaria)|Altezza della rete (0: regolamentare)|Netzhöhe (0: regelkonform)|Altura da rede (0: regulamentar)|Hálómagasság (0: szabványos)|球网高度(0:标准)|ネットの高さ(0:規定値)|जाल की ऊँचाई (0: नियमानुसार)|Высота сетки (0: по правилам)|Висота сітки (0: за правилами)|ارتفاع الشبكة (0: نظامي)
Couleur des équipements|Equipment colour|Color del equipamiento|Colore delle attrezzature|Farbe der Ausstattung|Cor dos equipamentos|A felszerelés színe|器材颜色|設備の色|उपकरणों का रंग|Цвет оборудования|Колір обладнання|لون التجهيزات
Couleur des filets|Net colour|Color de las redes|Colore delle reti|Netzfarbe|Cor das redes|A hálók színe|球网颜色|ネットの色|जालों का रंग|Цвет сеток|Колір сіток|لون الشباك
Clôture|Fence|Valla|Recinzione|Zaun|Vedação|Kerítés|围栏|フェンス|बाड़|Ограждение|Огорожа|السياج
Type de clôture|Fence type|Tipo de valla|Tipo di recinzione|Zauntyp|Tipo de vedação|Kerítés típusa|围栏类型|フェンスの種類|बाड़ का प्रकार|Тип ограждения|Тип огорожі|نوع السياج
Côtés clos|Fenced sides|Lados vallados|Lati recintati|Eingezäunte Seiten|Lados vedados|Bekerített oldalak|围合的边|フェンスを設ける辺|बाड़ वाली भुजाएँ|Ограждённые стороны|Огороджені сторони|الجوانب المسيّجة
Tour complet|All around|Perímetro completo|Perimetro completo|Ringsum|Perímetro completo|Teljes körben|全周|全周|पूरी परिधि|По всему периметру|По всьому периметру|المحيط الكامل
Derrière les buts|Behind the goals|Detrás de las porterías|Dietro le porte|Hinter den Toren|Atrás das balizas|A kapuk mögött|球门后方|ゴール裏|गोल के पीछे|За воротами|За воротами|خلف المرميين
Grands côtés|Long sides|Lados largos|Lati lunghi|Längsseiten|Lados maiores|Hosszú oldalak|长边|長辺|लंबी भुजाएँ|Длинные стороны|Довгі сторони|الجانبان الطويلان
Trois côtés|Three sides|Tres lados|Tre lati|Drei Seiten|Três lados|Három oldal|三边|3辺|तीन भुजाएँ|Три стороны|Три сторони|ثلاثة جوانب
Hauteur de la clôture|Fence height|Altura de la valla|Altezza della recinzione|Zaunhöhe|Altura da vedação|Kerítésmagasság|围栏高度|フェンスの高さ|बाड़ की ऊँचाई|Высота ограждения|Висота огорожі|ارتفاع السياج
Hauteur derrière les buts (0 : la même)|Height behind the goals (0: same)|Altura detrás de las porterías (0: la misma)|Altezza dietro le porte (0: la stessa)|Höhe hinter den Toren (0: gleich)|Altura atrás das balizas (0: a mesma)|Magasság a kapuk mögött (0: ugyanaz)|球门后方高度(0:相同)|ゴール裏の高さ(0:同じ)|गोल के पीछे ऊँचाई (0: वही)|Высота за воротами (0: та же)|Висота за воротами (0: та сама)|الارتفاع خلف المرميين (0: نفسه)
Écart au bord du terrain|Offset from the pitch edge|Separación del borde del terreno|Distanza dal bordo del campo|Abstand zum Spielfeldrand|Afastamento da borda do campo|Távolság a pálya szélétől|距场地边缘的距离|フィールド端からの離れ|मैदान के किनारे से दूरी|Отступ от края площадки|Відступ від краю майданчика|البعد عن حافة الملعب
Entraxe des poteaux|Post spacing (centre to centre)|Separación entre ejes de postes|Interasse dei pali|Achsabstand der Pfosten|Distância entre eixos dos postes|Oszlopok tengelytávolsága|立柱中心距|支柱の芯々間隔|खंभों की केंद्र-से-केंद्र दूरी|Шаг стоек (по осям)|Крок стійок (по осях)|المسافة بين محاور القوائم
Portillons|Pedestrian gates|Puertas peatonales|Cancelletti pedonali|Gehtore|Portões pedonais|Személykapuk|人行门|歩行者用ゲート|पैदल द्वार|Калитки|Хвіртки|بوابات المشاة
Un|One|Una|Uno|Eins|Um|Egy|一个|1か所|एक|Одна|Одна|واحدة
Deux|Two|Dos|Due|Zwei|Dois|Kettő|两个|2か所|दो|Две|Дві|اثنتان
Largeur des portillons|Pedestrian gate width|Anchura de las puertas peatonales|Larghezza dei cancelletti pedonali|Breite der Gehtore|Largura dos portões pedonais|A személykapuk szélessége|人行门宽度|歩行者用ゲートの幅|पैदल द्वारों की चौड़ाई|Ширина калиток|Ширина хвірток|عرض بوابات المشاة
Couleur de la clôture|Fence colour|Color de la valla|Colore della recinzione|Zaunfarbe|Cor da vedação|A kerítés színe|围栏颜色|フェンスの色|बाड़ का रंग|Цвет ограждения|Колір огорожі|لون السياج
Couleur des poteaux|Post colour|Color de los postes|Colore dei pali|Pfostenfarbe|Cor dos postes|Az oszlopok színe|立柱颜色|支柱の色|खंभों का रंग|Цвет стоек|Колір стійок|لون القوائم
Couleur du filet pare-ballons|Ball-stop netting colour|Color de la red parabalones|Colore della rete parapalloni|Farbe des Ballfangnetzes|Cor da rede de proteção de bolas|A labdafogó háló színe|挡球网颜色|防球ネットの色|बॉल-स्टॉप जाल का रंग|Цвет заградительной сетки|Колір загороджувальної сітки|لون شبكة صد الكرات
Éclairage|Lighting|Iluminación|Illuminazione|Beleuchtung|Iluminação|Világítás|照明|照明|प्रकाश व्यवस्था|Освещение|Освітлення|الإضاءة
Mâts d'éclairage|Lighting masts|Mástiles de iluminación|Pali di illuminazione|Lichtmasten|Mastros de iluminação|Világítóoszlopok|照明灯杆|照明柱|प्रकाश मस्तूल|Осветительные мачты|Освітлювальні щогли|أعمدة الإنارة
4 mâts|4 masts|4 mástiles|4 pali|4 Masten|4 mastros|4 oszlop|4 根灯杆|4本|4 मस्तूल|4 мачты|4 щогли|4 أعمدة
6 mâts|6 masts|6 mástiles|6 pali|6 Masten|6 mastros|6 oszlop|6 根灯杆|6本|6 मस्तूल|6 мачт|6 щогл|6 أعمدة
8 mâts|8 masts|8 mástiles|8 pali|8 Masten|8 mastros|8 oszlop|8 根灯杆|8本|8 मस्तूल|8 мачт|8 щогл|8 أعمدة
Hauteur des mâts|Mast height|Altura de los mástiles|Altezza dei pali di illuminazione|Masthöhe|Altura dos mastros|A világítóoszlopok magassága|灯杆高度|照明柱の高さ|मस्तूलों की ऊँचाई|Высота мачт|Висота щогл|ارتفاع أعمدة الإنارة
Couleur des mâts|Mast colour|Color de los mástiles|Colore dei pali di illuminazione|Mastfarbe|Cor dos mastros|A világítóoszlopok színe|灯杆颜色|照明柱の色|मस्तूलों का रंग|Цвет мачт|Колір щогл|لون أعمدة الإنارة
Gazon naturel|Natural grass|Césped natural|Erba naturale|Naturrasen|Relva natural|Természetes gyep|天然草坪|天然芝|प्राकृतिक घास|Натуральный газон|Натуральний газон|عشب طبيعي
Gazon synthétique|Artificial turf|Césped artificial|Erba sintetica|Kunstrasen|Relva sintética|Műfű|人造草坪|人工芝|कृत्रिम घास|Искусственный газон|Штучний газон|عشب صناعي
Résine sportive|Acrylic sports surface|Resina deportiva|Resina sportiva|Acrylharzbelag|Resina desportiva|Sportgyanta burkolat|运动型丙烯酸面层|スポーツ用樹脂舗装|स्पोर्ट्स रेज़िन|Спортивное полимерное покрытие|Спортивне полімерне покриття|راتنج رياضي
Terre battue|Clay|Tierra batida|Terra battuta|Ziegelmehl|Terra batida|Salak|红土|クレー|क्ले|Грунт|Ґрунт|أرضية ترابية
Piste synthétique|Synthetic track|Pista sintética|Pista sintetica|Kunststoffbahn|Pista sintética|Műanyag futóburkolat|塑胶跑道|全天候トラック舗装|सिंथेटिक ट्रैक|Синтетическое покрытие дорожки|Синтетичне покриття доріжки|مضمار صناعي
Enrobé|Asphalt|Asfalto|Asfalto|Asphalt|Asfalto|Aszfalt|沥青|アスファルト|डामर|Асфальт|Асфальт|أسفلت
Béton|Concrete|Hormigón|Calcestruzzo|Beton|Betão|Beton|混凝土|コンクリート|कंक्रीट|Бетон|Бетон|خرسانة
Sable|Sand|Arena|Sabbia|Sand|Areia|Homok|沙|砂|रेत|Песок|Пісок|رمل
Sable stabilisé|Stabilised sand|Arena estabilizada|Sabbia stabilizzata|Stabilisierter Sand|Areia estabilizada|Stabilizált homok|稳定砂|安定化砂|स्थिरीकृत रेत|Стабилизированный песок|Стабілізований пісок|رمل مثبّت
Parquet|Wood flooring|Parqué|Parquet|Parkett|Parquet|Parketta|木地板|フローリング|लकड़ी का फर्श|Паркет|Паркет|باركيه
Glace|Ice|Hielo|Ghiaccio|Eis|Gelo|Jég|冰面|氷|बर्फ़|Лёд|Лід|جليد
Vert|Green|Verde|Verde|Grün|Verde|Zöld|绿色|グリーン|हरा|Зелёный|Зелений|أخضر
Bleu et vert|Blue and green|Azul y verde|Blu e verde|Blau und Grün|Azul e verde|Kék és zöld|蓝绿|ブルーとグリーン|नीला और हरा|Синий и зелёный|Синій і зелений|أزرق وأخضر
Bleu|Blue|Azul|Blu|Blau|Azul|Kék|蓝色|ブルー|नीला|Синий|Синій|أزرق
Rouge et vert|Red and green|Rojo y verde|Rosso e verde|Rot und Grün|Vermelho e verde|Piros és zöld|红绿|レッドとグリーン|लाल और हरा|Красный и зелёный|Червоний і зелений|أحمر وأخضر
Violet et vert|Purple and green|Violeta y verde|Viola e verde|Violett und Grün|Violeta e verde|Lila és zöld|紫绿|パープルとグリーン|बैंगनी और हरा|Фиолетовый и зелёный|Фіолетовий і зелений|بنفسجي وأخضر
Orange et bleu|Orange and blue|Naranja y azul|Arancione e blu|Orange und Blau|Laranja e azul|Narancs és kék|橙蓝|オレンジとブルー|नारंगी और नीला|Оранжевый и синий|Помаранчевий і синій|برتقالي وأزرق
Gris|Grey|Gris|Grigio|Grau|Cinzento|Szürke|灰色|グレー|धूसर|Серый|Сірий|رمادي
Ocre|Ochre|Ocre|Ocra|Ocker|Ocre|Okker|赭石色|オーカー|गेरुआ|Охра|Охра|مغرة
Noir|Black|Negro|Nero|Schwarz|Preto|Fekete|黑色|ブラック|काला|Чёрный|Чорний|أسود
Grillage|Chain-link mesh|Malla metálica|Rete metallica|Maschendraht|Rede metálica|Drótfonat|铁丝网|金網|तार की जाली|Сетка-рабица|Сітка-рабиця|شبك معدني
Panneaux rigides|Rigid mesh panels|Paneles rígidos|Pannelli rigidi|Stabgittermatten|Painéis rígidos|Merev táblás kerítés|刚性网片|溶接メッシュパネル|कठोर पैनल|Жёсткие панели|Жорсткі панелі|ألواح صلبة
Barreaudage|Bar railings|Barrotes|Recinzione a barre|Gitterstäbe|Gradeamento|Pálcás kerítés|栅栏杆|縦格子|सलाख़ों की बाड़|Решётчатое ограждение|Ґратчаста огорожа|قضبان
Main courante|Perimeter rail|Barandilla perimetral|Parapetto perimetrale|Spielfeldbarriere|Guarda perimetral|Pályakorlát|场边栏杆|周囲手すり|परिधि रेलिंग|Перильное ограждение|Перильна огорожа|درابزين محيطي
Filet pare-ballons|Ball-stop netting|Red parabalones|Rete parapalloni|Ballfangnetz|Rede de proteção de bolas|Labdafogó háló|挡球网|防球ネット|बॉल-स्टॉप जाल|Заградительная сетка|Загороджувальна сітка|شبكة صد الكرات
Palissade pleine|Solid fence|Valla opaca|Palizzata piena|Geschlossener Zaun|Vedação opaca|Tömör kerítés|实心围挡|目隠しフェンス|ठोस बाड़|Сплошной забор|Суцільний паркан|سياج مصمت
Parois de padel|Padel walls|Paredes de pádel|Pareti da padel|Padelwände|Paredes de padel|Padelfalak|板式网球围墙|パデル用壁面|पैडल की दीवारें|Стенки для падела|Стінки для падела|جدران البادل
Balustrade et vitrage|Boards and glass|Valla y cristales|Balaustra e vetri|Bande und Schutzglas|Tabelas e vidros|Palánk és plexi|界墙与防护玻璃|ボードとガラス|बोर्ड और काँच|Борта и защитное стекло|Борти та захисне скло|الحواجز والزجاج
Bancs de touche|Team benches|Banquillos|Panchine|Spielerbänke|Bancos de suplentes|Cserepadok|替补席|ベンチ|खिलाड़ियों की बेंचें|Скамейки запасных|Лави запасних|مقاعد البدلاء
Bancs|Benches|Bancos|Panche|Bänke|Bancos|Padok|长凳|ベンチのみ|बेंचें|Скамейки|Лави|مقاعد
Abris de touche|Dugout shelters|Banquillos cubiertos|Panchine coperte|Überdachte Spielerbänke|Bancos cobertos|Fedett cserepadok|带顶棚的替补席|屋根付きベンチ|छत वाली बेंचें|Крытые скамейки запасных|Криті лави запасних|مقاعد بدلاء مسقوفة
Longueur d'un banc|Bench length|Longitud de un banquillo|Lunghezza di una panchina|Länge einer Bank|Comprimento de um banco|Egy pad hossza|单个长凳长度|ベンチ1台の長さ|एक बेंच की लंबाई|Длина одной скамейки|Довжина однієї лави|طول المقعد الواحد
Côté des bancs|Bench side|Lado de los banquillos|Lato delle panchine|Seite der Bänke|Lado dos bancos|A padok oldala|替补席所在侧|ベンチの側|बेंचों की ओर|Сторона скамеек|Сторона лав|جهة المقاعد
Côté de la tribune|Grandstand side|Lado de la tribuna|Lato della tribuna|Tribünenseite|Lado da bancada|A lelátó oldalán|看台一侧|スタンド側|दर्शक दीर्घा की ओर|Со стороны трибуны|З боку трибуни|جهة المدرج
Côté opposé|Opposite side|Lado opuesto|Lato opposto|Gegenüberliegende Seite|Lado oposto|Szemközti oldal|对侧|反対側|विपरीत ओर|Противоположная сторона|Протилежний бік|الجهة المقابلة
Couleur des bancs|Bench colour|Color de los banquillos|Colore delle panchine|Farbe der Bänke|Cor dos bancos|A padok színe|长凳颜色|ベンチの色|बेंचों का रंग|Цвет скамеек|Колір лав|لون المقاعد
Couleur des assises|Seat colour|Color de los asientos|Colore delle sedute|Farbe der Sitzflächen|Cor dos assentos|Az ülőfelületek színe|座面颜色|座面の色|बैठने की सतह का रंग|Цвет сидений|Колір сидінь|لون سطح الجلوس
Tribunes|Grandstands|Tribunas|Tribune|Tribünen|Bancadas|Lelátók|看台|スタンド|दर्शक दीर्घाएँ|Трибуны|Трибуни|المدرجات
Un grand côté|One long side|Un lado largo|Un lato lungo|Eine Längsseite|Um lado comprido|Egy hosszanti oldal|一个长边|長辺の片側|एक लंबी ओर|Одна длинная сторона|Одна довга сторона|جانب طويل واحد
Deux grands côtés|Both long sides|Los dos lados largos|I due lati lunghi|Beide Längsseiten|Os dois lados compridos|Mindkét hosszanti oldal|两个长边|長辺の両側|दोनों लंबी ओर|Обе длинные стороны|Обидві довгі сторони|الجانبان الطويلان
Quatre côtés|All four sides|Los cuatro lados|I quattro lati|Alle vier Seiten|Os quatro lados|Mind a négy oldal|四边|四辺すべて|चारों ओर|Четыре стороны|Чотири сторони|الجوانب الأربعة
Places|Seating|Plazas|Posti|Plätze|Lugares|Ülőhelyek|座位形式|座席|बैठने की जगह|Места|Місця|أماكن الجلوس
Gradins|Bench tiers|Gradas|Gradoni|Sitzstufen|Degraus de bancada|Ülőlépcsők|阶梯长凳|ベンチシート|सीढ़ीदार बेंचें|Скамьи на ступенях|Лави на сходинах|مصاطب
Sièges|Individual seats|Asientos|Seggiolini|Einzelsitze|Cadeiras|Székek|独立座椅|個別シート|अलग-अलग सीटें|Отдельные сиденья|Окремі сидіння|مقاعد فردية
Rangs|Rows|Filas|File|Reihen|Filas|Sorok|排数|列数|कतारें|Ряды|Ряди|الصفوف
Longueur (0 : celle du terrain)|Length (0: same as the field)|Longitud (0: la del terreno)|Lunghezza (0: quella del campo)|Länge (0: wie das Spielfeld)|Comprimento (0: o do campo)|Hossz (0: a pályáéval azonos)|长度（0：与场地相同）|長さ（0：フィールドと同じ）|लंबाई (0: मैदान जितनी)|Длина (0: как у площадки)|Довжина (0: як у майданчика)|الطول (0: بطول الملعب)
Hauteur du premier rang|Height of the first row|Altura de la primera fila|Altezza della prima fila|Höhe der ersten Reihe|Altura da primeira fila|Az első sor magassága|第一排高度|最前列の高さ|पहली कतार की ऊँचाई|Высота первого ряда|Висота першого ряду|ارتفاع الصف الأول
Profondeur d'un rang|Row depth|Profundidad de una fila|Profondità di una fila|Tiefe einer Reihe|Profundidade de uma fila|Egy sor mélysége|每排进深|1列の奥行き|एक कतार की गहराई|Глубина ряда|Глибина ряду|عمق الصف
Hauteur d'un rang|Row rise|Altura de una fila|Alzata di una fila|Höhe einer Reihe|Altura de uma fila|Egy sor magassága|每排升高|1列の段差|एक कतार की ऊँचाई|Высота ряда|Висота ряду|ارتفاع الصف
Couverture|Roof|Cubierta|Copertura|Überdachung|Cobertura|Tető|顶棚|屋根|छत|Навес|Навіс|السقف
Couleur des gradins|Tier colour|Color de las gradas|Colore dei gradoni|Farbe der Stufen|Cor dos degraus|A lépcsők színe|阶梯颜色|段床の色|सीढ़ियों का रंग|Цвет ступеней|Колір сходин|لون المصاطب
Couleur des sièges|Seat colour|Color de los asientos|Colore dei seggiolini|Farbe der Sitze|Cor das cadeiras|A székek színe|座椅颜色|シートの色|सीटों का रंग|Цвет сидений|Колір сидінь|لون المقاعد
Couleur des garde-corps|Guardrail colour|Color de las barandillas|Colore dei parapetti|Farbe der Geländer|Cor dos guarda-corpos|A korlátok színe|栏杆颜色|手すりの色|रेलिंग का रंग|Цвет ограждений|Колір огороджень|لون الدرابزين
Couleur de la couverture|Roof colour|Color de la cubierta|Colore della copertura|Farbe der Überdachung|Cor da cobertura|A tető színe|顶棚颜色|屋根の色|छत का रंग|Цвет навеса|Колір навісу|لون السقف
{0} places assises|{0} seats|{0} plazas sentadas|{0} posti a sedere|{0} Sitzplätze|{0} lugares sentados|{0} ülőhely|{0} 个座位|座席 {0} 席|{0} बैठने की जगहें|Сидячих мест: {0}|Сидячих місць: {0}|{0} مقعد جلوس
`;
function pose() { try { const o = typeof I18N_ORDER7 !== 'undefined' ? I18N_ORDER7 : ['en', 'es', 'it', 'de', 'pt', 'hu', 'zh', 'ja', 'hi', 'ru', 'uk', 'ar']; for (const l of TR.trim().split('\n')) { const t = l.split('|'), fr = t.shift(); t.forEach((x, i) => { const g = o[i]; if (!g || !x) return; I18N[g] = I18N[g] || {}; if (I18N[g][fr] === undefined) I18N[g][fr] = x; }); } } catch (e) { console.warn('[terrains de sport] traductions', e); } }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pose); else pose(); addEventListener('load', pose);
window.BPO_tsportLangues = { TR, pose };
})();
