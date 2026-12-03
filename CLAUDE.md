# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projet

Citronnade : jeu 100 % JavaScript de gestion d'une boutique de vente de citronnades.
Inspiré du programme « Citronnade » publié dans la revue Hebdogiciel en 1985 (catégorie Exelvision EXL100).

## État du dépôt

Squelette posé : JavaScript sans bibliothèque ni build, modules ES chargés par `index.html`, tests avec `node --test`.

- `src/sim/` : simulation (sans DOM, testée) ; `src/engine/` : moteurs de rendu copiés de `cdc/maquettes/` (scripts classiques) ; `src/main.js` : point d'entrée.
- `test/` : tests `*.test.js` important `../src/sim/<module>.js`.
- `cdc/` : cahier des charges et maquettes.

## Commandes

- `npm test` : tous les tests.
- `node --test test/<fichier>.test.js` : un seul fichier de test.
- Ouvrir `index.html` (ou `python -m http.server` si le navigateur bloque les modules en `file://`).
- `node tools/simulate-summer.js` : simulation d'un été complet (à venir).
