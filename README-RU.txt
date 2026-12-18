ХРУЩЁВКИ-85 — сборка Windows EXE

Как получить EXE через GitHub:
1. Распакуй содержимое архива в корень своего GitHub-репозитория.
   В корне должны лежать index.html, main.js, package.json и папка .github.
2. Загрузи изменения в ветку main (или master).
3. Открой репозиторий на GitHub → вкладка Actions.
4. Выбери workflow «Build Windows EXE» и нажми Run workflow.
   Также сборка запускается автоматически после push в main/master.
5. Открой завершившийся запуск workflow, прокрути вниз до Artifacts.
6. Скачай Khrushchevki85-Windows-EXE.zip и распакуй его.

Внутри будут два EXE:
- Khrushchyovki-85 1.0.0.exe — portable-версия, запускается без установки.
- Хрущёвки-85 Setup 1.0.0.exe — установщик.

Для локального запуска разработки нужны Node.js 22 или новее:
  npm install
  npm start

Для локальной сборки на Windows:
  npm install
  npm run dist:win
