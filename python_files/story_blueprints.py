"""
Fairy tale blueprints for story customization feature.

Each blueprint contains:
- id: unique identifier
- title_tr: Turkish title
- core_theme: main theme/moral
- summary: brief summary
- characters: list of main characters with descriptions
- beats: list of story beats/key plot points
- must_keep: elements that must be preserved
- flexible_elements: elements that can be modified
"""

STORY_BLUEPRINTS = [
    {
        "id": "cinderella",
        "title_tr": "Külkedisi",
        "core_theme": "İyilik, umut ve sabır - iyi kalpli bir kız, zor şartlara rağmen hayal kurmaktan vazgeçmez ve iyiliğinin karşılığını alır",
        "summary": "İyi kalpli bir kız, zor şartlara rağmen hayal kurmaktan vazgeçmez ve iyiliğinin karşılığını alır.",
        "characters": [
            {"name": "Külkedisi", "role": "Ana karakter, iyi kalpli ve sabırlı"},
            {"name": "Üvey anne", "role": "Zorlu karakter"},
            {"name": "Üvey kardeşler", "role": "Zorlu karakterler"},
            {"name": "Peri", "role": "Yardımcı, iyiliği ödüllendiren"},
            {"name": "Prens", "role": "İyi kalpli, sevgi dolu"},
        ],
        "beats": [
            "Zor yaşam ve hayalleri",
            "Sarayda balo duyurusu",
            "Engellenmesi",
            "Perinin yardımı",
            "Balodaki büyülü an",
            "Gece yarısı kaçış",
            "Cam ayakkabıyla bulunma",
        ],
        "must_keep": [
            "Balo",
            "Gece yarısı",
            "Cam ayakkabı",
        ],
        "flexible_elements": [
            "Peri türü",
            "Yardımcı hayvanlar",
            "Balo ortamı",
        ],
    },
    {
        "id": "little_red_riding_hood",
        "title_tr": "Kırmızı Başlıklı Kız",
        "core_theme": "Dikkat, güven ve kurallara uymak - ormanda yolculuk yapan küçük bir kız, dikkatli olmayı öğrenir",
        "summary": "Ormanda yolculuk yapan küçük bir kız, dikkatli olmayı öğrenir.",
        "characters": [
            {"name": "Kırmızı Başlıklı Kız", "role": "Ana karakter, meraklı ve iyi niyetli"},
            {"name": "Anne", "role": "Bilge, sevgi dolu"},
            {"name": "Büyükanne", "role": "Bilge, sevgi dolu"},
            {"name": "Kurt", "role": "Antagonist, kurnaz (ama korkutucu olmayabilir)"},
        ],
        "beats": [
            "Anne görevi verir",
            "Ormanda yolculuk",
            "Kurtla karşılaşma",
            "Yanlış karar",
            "Tehlike anı",
            "Kurtuluş",
            "Güvenli dönüş",
        ],
        "must_keep": [
            "Orman",
            "Büyükanne",
            "Kurt karakteri (ama korkutucu olmayabilir)",
        ],
        "flexible_elements": [
            "Kurdun korkutuculuğu",
            "Yardımcı karakter",
        ],
    },
    {
        "id": "snow_white",
        "title_tr": "Pamuk Prenses",
        "core_theme": "Dostluk, kıskançlık ve iyilik - iyi kalpli bir kız, dostluğun gücüyle zorlukları aşar",
        "summary": "İyi kalpli bir kız, dostluğun gücüyle zorlukları aşar.",
        "characters": [
            {"name": "Pamuk Prenses", "role": "Ana karakter, iyi kalpli ve sevgi dolu"},
            {"name": "Kraliçe", "role": "Kıskanç karakter"},
            {"name": "Yedi cüceler", "role": "Dostlar, yardımcılar"},
        ],
        "beats": [
            "Kıskanç kraliçe",
            "Ormana kaçış",
            "Cücelerle tanışma",
            "Tehlike",
            "Uyku hali",
            "Uyanış ve mutluluk",
        ],
        "must_keep": [
            "Cüceler",
            "Elma",
            "Orman",
        ],
        "flexible_elements": [
            "Cüce sayısı",
            "Tehlikenin yumuşatılması",
        ],
    },
    {
        "id": "three_little_pigs",
        "title_tr": "Üç Küçük Domuzcuk",
        "core_theme": "Çalışkanlık, sabır ve planlama - üç kardeş, farklı seçimlerin sonuçlarını öğrenir",
        "summary": "Üç kardeş, farklı seçimlerin sonuçlarını öğrenir.",
        "characters": [
            {"name": "Domuzcuklar", "role": "Ana karakterler, farklı yaklaşımları temsil eder"},
            {"name": "Kurt", "role": "Antagonist (ama korkutucu olmayabilir)"},
        ],
        "beats": [
            "Ev yapma kararı",
            "Kolay yol",
            "Zor ama sağlam yol",
            "Kurt saldırısı",
            "Dayanıklı ev",
            "Güvenli son",
        ],
        "must_keep": [
            "Üç ev",
            "Kurt karakteri",
            "Üfleme",
        ],
        "flexible_elements": [
            "Ev malzemeleri",
            "Kurdun mizacı",
        ],
    },
    {
        "id": "hansel_gretel",
        "title_tr": "Hansel ve Gretel",
        "core_theme": "Zeka, kardeşlik ve cesaret - iki kardeş, zor bir durumda birlikte çözüm bulur",
        "summary": "İki kardeş, zor bir durumda birlikte çözüm bulur.",
        "characters": [
            {"name": "Hansel", "role": "Ana karakter, zeki ve cesur"},
            {"name": "Gretel", "role": "Ana karakter, zeki ve cesur"},
            {"name": "Cadı", "role": "Antagonist (ama korkutucu olmayabilir)"},
        ],
        "beats": [
            "Ormanda kaybolma",
            "İz bırakma",
            "Şeker ev",
            "Tehlike",
            "Zeka ile kurtuluş",
            "Eve dönüş",
        ],
        "must_keep": [
            "Orman",
            "Şeker ev",
        ],
        "flexible_elements": [
            "Cadının korku seviyesi",
        ],
    },
    {
        "id": "ugly_duckling",
        "title_tr": "Çirkin Ördek Yavrusu",
        "core_theme": "Özgüven ve kendini kabul - farklı olmak bazen en güzel şeydir",
        "summary": "Farklı olmak bazen en güzel şeydir.",
        "characters": [
            {"name": "Ördek yavrusu", "role": "Ana karakter, farklı ve sonunda güzel"},
            {"name": "Diğer hayvanlar", "role": "Yan karakterler"},
        ],
        "beats": [
            "Dışlanma",
            "Yalnızlık",
            "Büyüme",
            "Değişim",
            "Kendini bulma",
            "Mutlu son",
        ],
        "must_keep": [
            "Dönüşüm",
        ],
        "flexible_elements": [
            "Hayvan türleri",
        ],
    },
    {
        "id": "rapunzel",
        "title_tr": "Rapunzel",
        "core_theme": "Özgürlük ve umut - yüksek bir kuleden dünyayı keşfetme hayali",
        "summary": "Yüksek bir kuleden dünyayı keşfetme hayali.",
        "characters": [
            {"name": "Rapunzel", "role": "Ana karakter, özgürlük arayan"},
            {"name": "Cadı", "role": "Antagonist (ama korkutucu olmayabilir)"},
            {"name": "Prens", "role": "Yardımcı, iyi kalpli"},
        ],
        "beats": [
            "Kulede yaşam",
            "Dış dünyaya merak",
            "Yardım",
            "Özgürlük",
            "Mutlu gelecek",
        ],
        "must_keep": [
            "Kule",
            "Uzun saç",
        ],
        "flexible_elements": [
            "Yardımcı karakter",
        ],
    },
    {
        "id": "jack_and_beanstalk",
        "title_tr": "Jack ve Fasulye Sırığı",
        "core_theme": "Cesaret ve merak - cesur bir çocuk, büyük bir maceraya atılır",
        "summary": "Cesur bir çocuk, büyük bir maceraya atılır.",
        "characters": [
            {"name": "Jack", "role": "Ana karakter, cesur ve meraklı"},
            {"name": "Dev", "role": "Antagonist (ama korkutucu olmayabilir)"},
        ],
        "beats": [
            "Fasulyeler",
            "Büyüyen sırık",
            "Gökyüzüne yolculuk",
            "Devle karşılaşma",
            "Kurtuluş",
            "Eve dönüş",
        ],
        "must_keep": [
            "Dev karakteri",
            "Fasulye",
        ],
        "flexible_elements": [
            "Devin iyi/kötü olması",
        ],
    },
    {
        "id": "bremen_musicians",
        "title_tr": "Bremen Mızıkacıları",
        "core_theme": "Dostluk ve işbirliği - birlikte hareket etmek her zaman daha güçlüdür",
        "summary": "Birlikte hareket etmek her zaman daha güçlüdür.",
        "characters": [
            {"name": "Eşek", "role": "Ana karakter, müzik sevici"},
            {"name": "Köpek", "role": "Ana karakter, müzik sevici"},
            {"name": "Kedi", "role": "Ana karakter, müzik sevici"},
            {"name": "Horoz", "role": "Ana karakter, müzik sevici"},
        ],
        "beats": [
            "Yola çıkış",
            "Tanışma",
            "Birlik olma",
            "Tehlike",
            "Akıllıca çözüm",
            "Yeni yuva",
        ],
        "must_keep": [
            "Müzik",
            "Hayvanlar",
        ],
        "flexible_elements": [
            "Hayvan türleri",
        ],
    },
    {
        "id": "goldilocks",
        "title_tr": "Altın Saçlı Kız ve Üç Ayı",
        "core_theme": "Saygı ve denge - her şeyin fazlası da azı da iyi değildir",
        "summary": "Her şeyin fazlası da azı da iyi değildir.",
        "characters": [
            {"name": "Altın Saçlı Kız", "role": "Ana karakter, meraklı"},
            {"name": "Anne ayı", "role": "Yan karakter, bilge"},
            {"name": "Baba ayı", "role": "Yan karakter, bilge"},
            {"name": "Yavru ayı", "role": "Yan karakter, sevimli"},
        ],
        "beats": [
            "Ormanda ev",
            "Deneme",
            "Yanlış davranış",
            "Fark etme",
            "Özür",
            "Ders çıkarma",
        ],
        "must_keep": [
            "Üç ayı",
            "Ev",
        ],
        "flexible_elements": [
            "Sonun yumuşatılması",
        ],
    },
]

def get_blueprint_by_id(tale_id: str) -> dict | None:
    """Get a blueprint by its ID."""
    for blueprint in STORY_BLUEPRINTS:
        if blueprint.get("id") == tale_id:
            return blueprint
    return None

def get_all_blueprints() -> list[dict]:
    """Get all available blueprints."""
    return STORY_BLUEPRINTS

