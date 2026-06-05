"""
Customization questions configuration for story customization feature.

Defines 8 questions that users answer when customizing a fairy tale:
1-6: Same as existing form questions
7-8: New questions for tone and fear_level
"""

CUSTOMIZATION_QUESTIONS = [
    {
        "id": "main_purpose",
        "question_text": "Hikayenin amacı ne olsun?",
        "input_type": "select",
        "options": [
            {"value": "", "label": "Bir amaç seçin..."},
            {"value": "Supporting Bedtime Transition", "label": "Uykuya Geçişi Destekleme"},
            {"value": "Emotional Growth", "label": "Duygusal Gelişim"},
            {"value": "Teaching English", "label": "İngilizce Öğretme"},
            {"value": "Moral Values", "label": "Ahlaki Değerler"},
        ],
        "required": True,
    },
    {
        "id": "concept_value",
        "question_text": "Öğretmek istediğiniz belirli bir kavram veya değer var mı?",
        "input_type": "select",
        "options": [
            {"value": "", "label": "Bir kavram veya değer seçin (isteğe bağlı)..."},
            {"value": "Sharing", "label": "Paylaşma"},
            {"value": "Kindness", "label": "Nezaket"},
            {"value": "Patience", "label": "Sabır"},
            {"value": "Courage", "label": "Cesaret"},
            {"value": "Teamwork", "label": "Takım Çalışması"},
            {"value": "Protecting Nature", "label": "Doğayı Korumak"},
            {"value": "Responsibility", "label": "Sorumluluk"},
            {"value": "Honesty", "label": "Dürüstlük"},
            {"value": "Friendship", "label": "Arkadaşlık"},
        ],
        "required": False,
    },
    {
        "id": "foreign_words",
        "question_text": "Yabancı kelimelerin dahil edilmesini ister misiniz?",
        "input_type": "radio",
        "options": [
            {"value": "none", "label": "Hiç"},
            {"value": "few", "label": "Az"},
            {"value": "some", "label": "Bazı"},
            {"value": "phrases", "label": "İfadeler"},
        ],
        "required": True,
    },
    {
        "id": "perspective",
        "question_text": "Hikâye perspektifi nasıl olsun?",
        "input_type": "radio",
        "options": [
            {"value": "first_person", "label": "İçinde (ben/biz)"},
            {"value": "third_person", "label": "Dışarıdan (o)"},
        ],
        "required": True,
    },
    {
        "id": "include_child_name",
        "question_text": "Çocuğunuzun adını hikayeye ekleyelim mi?",
        "input_type": "radio",
        "options": [
            {"value": "yes", "label": "Evet"},
            {"value": "no", "label": "Hayır"},
        ],
        "required": True,
    },
    {
        "id": "length",
        "question_text": "Hikaye ne kadar uzun olsun?",
        "input_type": "radio",
        "options": [
            {"value": "short", "label": "Kısa"},
            {"value": "medium", "label": "Orta"},
            {"value": "long", "label": "Uzun"},
        ],
        "required": True,
    },
    {
        "id": "tone",
        "question_text": "Hikâye tonu",
        "input_type": "radio",
        "options": [
            {"value": "very_soft", "label": "Çok yumuşak & sakin"},
            {"value": "fun", "label": "Eğlenceli"},
            {"value": "adventure_safe", "label": "Macera dolu ama güvenli"},
        ],
        "required": True,
    },
    {
        "id": "fear_level",
        "question_text": "Korku / gerilim seviyesi",
        "input_type": "radio",
        "options": [
            {"value": "none", "label": "Hiç yok"},
            {"value": "very_light", "label": "Çok hafif"},
            {"value": "fairy_tale_safe", "label": "Masalsı (korkutmayan)"},
        ],
        "required": True,
    },
]

