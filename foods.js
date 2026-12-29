'use strict';
// Grundnahrungsmittel: Name|übliche Portion g|kcal|Eiweiß|Kohlenhydrate|Fett (gerundete Richtwerte pro 100 g).
// Damit die Suche auch ohne Internet und ohne Open Food Facts etwas findet.
const FOODS = `Haferflocken|50|370|13|59|7
Müsli ungesüßt|60|360|11|60|7
Cornflakes|40|375|7|84|1
Skyr natur|200|63|11|4|0.2
Magerquark|250|67|12|4|0.2
Speisequark 20 %|200|105|11|3.5|5
Naturjoghurt 3,5 %|150|65|3.8|4.8|3.6
Naturjoghurt 1,5 %|150|49|4|5|1.5
Griechischer Joghurt 10 %|150|125|5.5|4|10
Hüttenkäse / Körniger Frischkäse|200|98|12|3|4.3
Milch 3,5 %|200|65|3.4|4.8|3.6
Milch 1,5 %|200|47|3.4|4.9|1.5
Haferdrink|200|45|0.8|7.5|1.3
Sojadrink ungesüßt|200|33|3.3|0.5|1.9
Banane|120|93|1.1|21|0.3
Apfel|150|54|0.3|12|0.2
Birne|150|57|0.4|13|0.3
Orange|150|47|1|9.5|0.2
Mandarine|60|50|0.7|10.5|0.3
Trauben|125|69|0.7|16|0.3
Kiwi|75|58|1|11.5|0.6
Mango|150|62|0.6|13.5|0.4
Ananas|125|55|0.5|12.5|0.2
Wassermelone|250|34|0.6|7.5|0.2
Erdbeeren|150|33|0.8|5.8|0.4
Himbeeren|125|38|1.2|5|0.6
Heidelbeeren|125|50|0.7|10|0.5
Beerenmischung TK|125|42|1|7|0.5
Rosinen|30|300|2.8|70|0.5
Datteln getrocknet|30|285|2|67|0.4
Ei|60|140|12.5|0.7|9.8
Rührei mit Butter|150|165|11.5|1|13
Eiklar|100|48|11|0.7|0.1
Vollkornbrot|50|215|7.5|39|1.5
Roggenmischbrot|50|225|6.5|45|1.1
Toastbrot|25|265|8|48|3.7
Weizenbrötchen|50|270|9|54|1.5
Vollkornbrötchen|60|235|9|43|2
Laugenbrezel|85|265|8|51|3
Croissant|60|405|8|44|22
Knäckebrot|10|335|10|65|1.7
Wrap Weizen|60|310|8|51|7.5
Reiswaffeln|8|385|8|82|3
Nudeln gekocht|250|150|5.5|29|0.9
Nudeln roh|100|355|12.5|71|1.8
Vollkornnudeln gekocht|250|140|5.8|25|1.2
Reis gekocht|200|130|2.7|28|0.3
Reis roh|75|350|7.5|78|0.7
Naturreis gekocht|200|120|2.7|24.5|1
Kartoffeln gekocht|250|73|2|15|0.1
Kartoffelpüree|200|85|2|13|2.8
Bratkartoffeln|200|135|2.3|17|6
Pommes frites|150|290|3.5|36|14
Süßkartoffel gegart|200|85|1.6|18|0.2
Couscous gekocht|200|115|3.8|23|0.3
Bulgur gekocht|200|95|3|18|0.3
Quinoa gekocht|200|120|4.4|21|1.9
Gnocchi|200|165|4.5|35|0.5
Linsen gekocht|150|110|9|16|0.5
Kichererbsen gekocht|125|130|8|18|2.5
Kidneybohnen Dose|125|100|7.5|14|0.6
Weiße Bohnen in Tomatensoße|200|82|4.7|13|0.4
Erbsen gekocht|100|78|5.5|11|0.5
Mais Dose|80|85|3|15|1.5
Hähnchenbrust gebraten|150|150|31|0|3
Hähnchenbrust roh|150|106|23.5|0|1.2
Hähnchenschenkel mit Haut|150|215|25|0|12.5
Putenbrust roh|150|107|24|0|1
Rinderhackfleisch roh|125|212|20|0|14.5
Gemischtes Hackfleisch roh|125|240|18.5|0|18.5
Rindersteak roh|200|130|22|0|4.5
Schweineschnitzel roh|150|107|22|0|2
Schnitzel paniert|180|225|17|14|11
Bratwurst|120|285|13|1|25.5
Salami|25|375|21|1|32
Kochschinken|30|112|20|1|3.2
Putenbrustaufschnitt|30|105|21|1.5|1.5
Leberwurst|25|315|14|1.5|28
Lachs|150|202|20|0|13.5
Thunfisch in eigenem Saft|130|108|25|0|0.8
Fischstäbchen|150|200|13|19|8
Tofu natur|125|140|15|1.5|8.5
Räuchertofu|100|170|17.5|2|10
Falafel|100|235|8|24|11
Gouda|30|355|24.5|0.1|28.5
Emmentaler|30|385|28.5|0.1|30
Mozzarella|125|245|18|1.5|18.5
Feta|50|275|16.5|0.7|23
Parmesan|15|400|35|0.1|29
Camembert 45 %|30|285|21|0.1|22
Frischkäse Doppelrahm|30|255|5.5|3.5|24.5
Butter|10|740|0.7|0.7|82
Margarine|10|640|0.2|0.4|71
Olivenöl|10|885|0|0|100
Rapsöl|10|885|0|0|100
Sahne 30 %|30|290|2.4|3.3|30
Schmand|30|235|2.5|3.5|24
Mayonnaise|15|720|1|2|79
Ketchup|20|105|1.2|24|0.1
Senf|10|90|6|5|5
Hummus|50|245|7|12|18
Pesto|40|430|5|6|42
Tomatensoße|150|45|1.5|6.5|1.2
Tomate|100|19|1|2.8|0.2
Gurke|100|13|0.6|1.9|0.2
Paprika rot|150|37|1.1|6.4|0.4
Karotte|100|38|0.9|7|0.2
Brokkoli|150|34|3.5|2.7|0.3
Blumenkohl|150|27|2.4|2.6|0.3
Zucchini|150|20|1.6|2.2|0.3
Spinat|150|21|2.7|0.7|0.4
Champignons|100|21|3.3|0.6|0.3
Zwiebel|50|32|1.2|5.5|0.2
Kopfsalat|50|14|1.2|1.1|0.2
Avocado|80|160|1.8|2|16
Mandeln|25|610|24|6|54
Walnüsse|25|700|15.5|7|68
Haselnüsse|25|655|14.5|6.5|63
Erdnüsse geröstet|25|610|26|10|50
Erdnussmus|20|620|27|12|51
Leinsamen|10|500|22|3|37
Chiasamen|15|445|18|4|31
Honig|20|325|0.4|80|0
Marmelade|20|250|0.3|61|0.1
Nuss-Nougat-Creme|20|540|6|57|31
Zucker|5|400|0|100|0
Vollmilchschokolade|20|540|7.5|57|31
Zartbitterschokolade 70 %|20|580|8.5|34|43
Kartoffelchips|30|540|6|51|34
Kekse|25|480|6.5|66|20
Eiscreme Vanille|75|205|3.8|23|10.5
Käsekuchen|125|270|8|26|15
Pizza Margherita|350|235|10|30|8
Pizza Salami|350|255|11|28|10.5
Döner im Fladenbrot|350|215|12|19|10
Hamburger|110|250|13|28|9.5
Proteinpulver Whey|30|385|78|7|5.5
Proteinriegel|50|360|33|32|11
Kaffee schwarz|200|2|0.2|0.3|0
Cola|330|42|0|10.6|0
Apfelschorle|300|26|0.1|6.3|0
Orangensaft|200|44|0.7|9.5|0.2
Bier|500|42|0.5|3.1|0
Bier alkoholfrei|500|25|0.4|5.3|0
Rotwein|200|84|0.1|2.6|0`.split('\n').map(z => {
  const [name, g, k, p, c, f] = z.split('|');
  return { name, g: +g, k: +k, p: +p, c: +c, f: +f };
});
