from dotenv import load_dotenv
from openai import OpenAI
from models import StoryPreferences, ForeignWordsLevel, Perspective, StoryLength
from story_service import generate_story_sync
from config import get_config

load_dotenv()


def main():
    """Example usage of the story generation service."""
    client = OpenAI(timeout=get_config().openai_timeout_sec)
    
    # Example story preferences
    preferences = StoryPreferences(
        main_purpose="bedtime transition",
        foreign_words=ForeignWordsLevel.SOME,
        favorites=["unicorns", "cars", "teddy bear"],
        perspective=Perspective.FIRST_PERSON,
        length=StoryLength.MEDIUM,
    )
    
    print("Generating story with preferences:")
    print(f"  Purpose: {preferences.main_purpose}")
    print(f"  Foreign words: {preferences.foreign_words}")
    print(f"  Favorites: {preferences.favorites}")
    print(f"  Perspective: {preferences.perspective}")
    print(f"  Length: {preferences.length}")
    print("\n" + "="*50 + "\n")
    
    try:
        gen = generate_story_sync(preferences, client=client, model="gpt-5.1")
        print("Generated Story:")
        print(gen.story_text)
    except Exception as e:
        print(f"Error generating story: {e}")


if __name__ == "__main__":
    main()
