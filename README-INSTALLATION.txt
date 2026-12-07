CLINIPHARM — ÉTAPE 26 : SERVEUR CENTRAL LOCAL

Objectif
- 1 PC serveur local
- jusqu'à 10 postes clients sur le même réseau Ethernet
- aucun Internet nécessaire
- synchronisation automatique des données
- notifications temps réel par Server-Sent Events
- sauvegarde centrale dans data/clinipharm-state.json
- le client garde aussi une sauvegarde locale navigateur en secours

Installation rapide sur le PC serveur
1. Installer Node.js LTS.
2. Copier tout le dossier Clinipharm-Etape26-MultiPostes-Serveur sur le PC serveur.
3. Brancher le serveur et les postes au même réseau Ethernet.
4. Double-cliquer sur start-clinipharm.bat.
5. Sur le serveur : ouvrir http://localhost:8080
6. Trouver l'adresse IP LAN du serveur avec `ipconfig` (exemple 192.168.1.20).
7. Sur chaque poste client : ouvrir http://192.168.1.20:8080

Important
- Le serveur doit rester allumé pour le partage centralisé.
- Internet n'est pas nécessaire.
- Si le serveur est indisponible, le navigateur conserve ses données locales, mais les modifications ne sont pas centralisées tant que le serveur n'est pas revenu.
- Le serveur utilise une base JSON centrale à cette étape. Une étape ultérieure pourra ajouter une base SQL si nécessaire, sans changer l'interface utilisateur.
- Le contrôle de concurrence utilise une révision : si deux postes modifient exactement en même temps, le second reçoit un conflit au lieu d'écraser silencieusement la modification centrale.
