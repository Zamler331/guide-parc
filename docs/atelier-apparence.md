# Atelier d’apparence

L’onglet **Constructeur** d’**Admin → Apparence** permet de partir de l’accueil classique ou d’une page vide. Le profil actif côté visiteur ne change qu’à la publication. Les onglets classiques et les réglages des icônes de carte restent disponibles.

## Avant la mise en ligne

Appliquer la [migration des médias](../supabase/migrations/20261201141922_home_builder_media.sql) sur le projet Supabase qui contient déjà `app_visual_profiles`. Elle crée le stockage privé `appearance-media`, sans modifier les règles des profils existants. Un éditeur peut importer et prévisualiser ses fichiers ; l’accueil public ne sert que les fichiers référencés par le profil publié.

## Fichiers

| Média | Formats | Taille par fichier |
| --- | --- | --- |
| Image ou logo | PNG, JPEG, WebP | 3 Mo |
| Police | WOFF2, WOFF | 0,6 Mo |
| Fond vidéo | MP4, WebM | 6 Mo |

L’import ajoute le fichier à la bibliothèque du compte éditeur. Retirer un bloc de la page ne supprime pas le fichier de la bibliothèque. N’utiliser que des médias et des polices dont le parc détient les droits nécessaires.

## Vérification d’un profil

1. Vérifier la lisibilité et les avertissements en aperçu **Compact** et **Standard**.
2. Pour une vidéo, choisir aussi une photo de remplacement. La vidéo est muette, peut être mise en pause et ne démarre pas automatiquement lorsque la réduction des animations est activée.
3. Enregistrer en brouillon, puis publier quand le profil est prêt.
4. Ouvrir le guide connecté pour synchroniser les images et les polices. Tester ensuite l’ouverture en mode avion : la photo remplace la vidéo.
