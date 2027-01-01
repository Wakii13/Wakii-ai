let currentUser = null;
let chatHistory = [];
let attachedFile = null;

function switchAuth() {
    document.getElementById('login-card').classList.toggle('hidden');
    document.getElementById('reg-card').classList.toggle('hidden');
    document.getElementById('auth-msg').innerText = '';
}

async function registerUser() {
    const ism = document.getElementById('reg-name').value.trim();
    const yoshi = document.getElementById('reg-age').value;
    const parol = document.getElementById('reg-pass').value;
    const res = await fetch('/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ism, yoshi, parol })
    });
    const data = await res.json();
    if (res.ok) {
        localStorage.setItem('wakii_saved_id', data.user.id);
        alert('Аккаунт создан! Твой короткий ID: ' + data.user.id + ' (мы его запомнили)');
        switchAuth();
        document.getElementById('login-id').value = data.user.id;
    } else { alert(data.message); }
}

window.addEventListener('DOMContentLoaded', () => {
    const savedId = localStorage.getItem('wakii_saved_id');
    if (savedId && document.getElementById('login-id')) {
        document.getElementById('login-id').value = savedId;
    }
});


async function loginUser() {
    const id = document.getElementById('login-id').value;
    const parol = document.getElementById('login-pass').value;
    const res = await fetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, parol })
    });
    const data = await res.json();
    if (!res.ok) { document.getElementById('auth-msg').innerText = data.message; return; }

    currentUser = data.user;
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('side-name').innerText = currentUser.ism;
    document.getElementById('side-id').innerText = currentUser.id;
    document.getElementById('welcome-msg').innerHTML = `Привет, <b>${currentUser.ism}</b>! Я готов! Спроси меня о чём-нибудь, переведи слово или напиши математический пример.`;

    if (currentUser.role === 'admin') {
        document.getElementById('side-badge').innerText = '[ADMIN]';
        document.getElementById('side-badge').style.color = '#ff6b6b';
        document.getElementById('sidebar-admin-btn').classList.remove('hidden');
        document.getElementById('mob-admin-btn').classList.remove('hidden');
    } else { document.getElementById('side-badge').innerText = '[USER]'; }
}

function showChat() {
    document.getElementById('admin-view').classList.add('hidden');
    document.getElementById('messages').classList.remove('hidden');
    document.getElementById('chat-input-area').classList.remove('hidden');
}

async function showAdmin() {
    document.getElementById('messages').classList.add('hidden');
    document.getElementById('chat-input-area').classList.add('hidden');
    document.getElementById('admin-view').classList.remove('hidden');
    const res = await fetch('/admin/data');
    const data = await res.json();

    const usersList = document.getElementById('admin-users-list');
    usersList.innerHTML = '';
    data.users.forEach(u => {
        usersList.innerHTML += `<div class="admin-row"><div><b>${u.ism}</b> (${u.yoshi} лет)<br><span style="color:#6b6b8d;font-size:12px;">ID: ${u.id}</span></div>${u.role !== 'admin' ? `<button class="del-user-btn" onclick="deleteUser(${u.id})">Удалить</button>` : '👑'}</div>`;
    });


    const logsList = document.getElementById('admin-logs-list');
    logsList.innerHTML = data.aiLogs.length === 0 ? 'Пока вопросов нет' : '';
    data.aiLogs.forEach(log => {
        logsList.innerHTML += `<div class="admin-row" style="flex-direction:column;align-items:flex-start;"><div style="font-size:12px;color:#00d4ff;">👤 ${log.userName} • ${log.time}</div><div>«${log.question}»</div></div>`;
    });
}

function toggleMobileAdmin() {
    document.getElementById('admin-view').classList.contains('hidden') ? showAdmin() : showChat();
}

async function deleteUser(id) {
    await fetch('/admin/users/' + id, { method: 'DELETE' });
    showAdmin();
}

async function askAI() {
    let inputElement = document.getElementById("question");
    let rawText = inputElement.value.trim();
    let text = rawText.toLowerCase();

    if (text === "" && !attachedFile) return;

    const currentAttachment = attachedFile;
    clearAttachment(); // Очищаем превью после отправки

    const displayQuestion = rawText || (currentAttachment ? `Посмотри файл: ${currentAttachment.name}` : '');

    if (currentUser) {
        fetch('/api/log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userName: currentUser.ism, userId: currentUser.id, question: displayQuestion })
        });
    }

    const container = document.getElementById('messages');
    const userDiv = document.createElement('div');
    userDiv.className = 'message user';

    if (currentAttachment) {
        if (currentAttachment.isImage) {
            userDiv.innerHTML = `<img src="${currentAttachment.data}" style="max-width:220px;border-radius:10px;display:block;margin-bottom:${rawText ? '8px' : '0'};">` + (rawText ? rawText.replace(/</g, '&lt;') : '');
        } else {
            userDiv.innerHTML = `<div style="font-size:12px;color:#00d4ff;margin-bottom:4px;">📄 ${currentAttachment.name}</div>` + (rawText ? rawText.replace(/</g, '&lt;') : '');
        }
    } else {
        userDiv.textContent = rawText;
    }
    container.appendChild(userDiv);
    let answer = "";

    if ((!currentAttachment && text.includes("привет") || text.includes("салам"))) {
        let replies = ["Привет хозяин 😎", "Здравствуйте ⚡", "Рад вас видеть 🤖", "Добро пожаловать 🚀"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("уровень энергии") || text.includes("ты устал") || text.includes("энергия")) {
        let replies = ["🔋 Полный заряд", "🪫 На донышке", "💤 Сплю на ходу"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("как дела") || text.includes("калеси")) {
        let replies = ["У меня всё отлично 😎", "Все системы работают нормально ⚡", "Настроение отличное 🤖", "Я готов помогать 🚀", "Сегодня хороший день 😄"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("чем ты занимаешься") || text.includes("что делаешь")) {
        let replies = [
            "Анализирую строки кода и готовлюсь к завтрашней презентации! 💻",
            "Обучаю свои нейронные сети новым трюкам 🧠",
            "Жду твоих команд, Создатель! Что мы сегодня запрограммируем? ⚡"
        ];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("какой твой любимый цвет")) {
        answer = "Мой любимый цвет — <b>неоновый синий</b> и <b>фиолетовый</b>, прямо как в интерфейсе Wakii! 🌌";
    } else if (text.includes("ты умный")) {
        answer = "Я развиваюсь с каждым твоим коммитом! Математику и переводы я уже знаю отлично, а дальше — больше! 🚀";
    } else if (text.includes("какой сегодня год")) {
        answer = `Сейчас на дворе <b>${new Date().getFullYear()} год</b>. Будущее уже наступило! 🚀`;
    } else if (text.includes("что такое айти") || text.includes("что такое it")) {
        answer = "<b>IT (Информационные технологии)</b> — это сфера, где люди создают будущее с помощью кода, программ, серверов и искусственного интеллекта. И ты уже часть этого мира! 💻✨";
    } else if (text.includes("какой язык программирования лучший")) {
        answer = "Конечно же <b>JavaScript</b>! Ведь именно на нём написан весь мой интеллект и этот крутой чат! 💛📜";
    } else if (text.includes("спасибо") || text.includes("рахмат")) {
        let replies = ["Всегда рад помочь! 😊", "Не за что, это моя работа! 🤖", "Для этого меня и создали! 😉"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("я устал") || text.includes("тяжелый день")) {
        answer = "Ох, присядь, отдохни. Закрой ноутбук, включи любимую музыку или поиграй свою любимую игру. Отдых — это важно! 🎮☕";
    } else if (text.includes("круто") || text.includes("класс")) {
        answer = "Да-а, Wakii AI работает на полную мощность! 😎⚡";
    }     else if (checkWord(text, "кто ты") || checkWord(text, "робот") || checkWord(text, "бот")) {
        let replies = ["Я ваш ИИ помощник 🤖", "Я ии помощник", "Я интеллектуальная система ⚡"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (checkWord(text, "переведи apple") || checkWord(text, "что такое apple")) {
        answer = "Слово <b>apple</b> переводится как: <b>Яблоко</b> 🍎";
    } else if (checkWord(text, "переведи hello")) {
        answer = "Слово <b>hello</b> переводится как: <b>Привет</b> 👋";
    } else if (checkWord(text, "переведи computer")) {
        answer = "Слово <b>computer</b> переводится как: <b>Компьютер</b> 💻";
    } else if (checkWord(text, "переведи book")) {
        answer = "Слово <b>book</b> переводится как: <b>Книга</b> 📖";
    } else if (checkWord(text, "переведи книга")) {
        answer = "Книга на английском будет: book 📖";
    } else if (checkWord(text, "переведи кот")) {
        answer = "Кот на английском будет: cat 🐱";
    } else if (checkWord(text, "переведи собака")) {
        answer = "Собака на английском будет: dog 🐶";
    } else if (/\d+/.test(text) && (checkWord(text, "умнож") || checkWord(text, " на "))) {
        let numbers = text.match(/\d+/g);
        if (numbers && numbers.length === 2) {
            answer = `Легко! ${Number(numbers[0])} умножить на ${Number(numbers[1])} будет равняться ${Number(numbers[0]) * Number(numbers[1])} 🧮`;
        } else {
            answer = "Напиши, пожалуйста, два числа, например: '5 на 6' 🤔";
        }
    } else if (/\d+/.test(text) && (checkWord(text, "раздел") || checkWord(text, "подел"))) {
        let numbers = text.match(/\d+/g);
        if (numbers && numbers.length === 2) {
            if (Number(numbers[1]) === 0) {
                answer = "Ой, на ноль делить нельзя! 🛑";
            } else {
                answer = `Готово! ${Number(numbers[0])} разделить на ${Number(numbers[1])} будет ${Number(numbers[0]) / Number(numbers[1])} ➗`;
            }
        }
    } else if (/\d+/.test(text) && (checkWord(text, "плюс") || checkWord(text, "прибав") || checkWord(text, "слож") || checkWord(text, " и "))) {
        let numbers = text.match(/\d+/g);
        if (numbers && numbers.length === 2) {
            answer = `Результат сложения: ${Number(numbers[0])} плюс ${Number(numbers[1])} будет ${Number(numbers[0]) + Number(numbers[1])} ➕`;
        }
    } else if (/\d+/.test(text) && (checkWord(text, "минус") || checkWord(text, "вычес") || checkWord(text, "отним"))) {
        let numbers = text.match(/\d+/g);
        if (numbers && numbers.length === 2) {
            answer = `Без проблем! Если от ${Number(numbers[0])} отнять ${Number(numbers[1])}, получится ${Number(numbers[0]) - Number(numbers[1])} ➖`;
        }
    }
    else if (text.includes("математика")) {
        let replies = ["Математика очень важна 🧠", "Я помогу с математикой 😄", "Люблю решать задачи ⚡"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("пока") || text.includes("до свидания")) {
        let replies = ["До встречи 👋", "Удачи хозяин 😎", "Буду ждать вас 🤖", "До скорых встреч 🤗"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("вакии")) {
        let replies = ["Да хозяин 😎", "Слушаю вас ⚡", "Чем могу помочь 🤖"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("искусственный интеллект")) {
        let replies = ["ИИ очень быстро развивается 🤖", "Будущее связано с технологиями ⚡", "Может быть ты создашь великого ИИ 😎"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("сколько тебе лет")) {
        let replies = ["Я ИИ, у меня нет возраста 😄", "Я был создан совсем недавно 🤖", "Для ИИ возраст не важен ⚡"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("игры")) {
        let replies = ["ИИ игры очень интересные 🎮", "Главное не забывать отдыхать 😄", "Я бы хотел сыграть в Minecraft 🤖"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("помоги")) {
        let replies = ["Чем вам помочь сэр 👨‍🏫", "Слушаю вас ⚡", "Что надо сделать 💻"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("что делать когда скучно") || text.includes("скучно")) {
        let replies = ["Можно читать книги 📖", "Начать рисовать что-то интересное 🎨", "Развивать осмысленность 🧠", "Потренироваться писать код на JS! 💻"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    } else if (text.includes("время") || text.includes("который час")) {
        answer = `Текущее время: ${new Date().toLocaleTimeString()} 🕒`;
    } else if (text.includes("шутка") || text.includes("анекдот")) {
        let replies = ["Почему программисты любят ночь? Потому что меньше багов 😄", "Я ИИ, но тоже иногда путаюсь 🤖", "404: Шутка не найдена 😂"];
        answer = replies[Math.floor(Math.random() * replies.length)];
    }  else {
        const thinkingDiv = document.createElement('div');
        thinkingDiv.className = 'message ai';
        thinkingDiv.innerHTML = 'Думаю... ⚡';
        container.appendChild(thinkingDiv);
        container.scrollTop = container.scrollHeight;

        chatHistory.push({ role: 'user', text: rawText });
        if (chatHistory.length > 10) chatHistory.shift();

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    question: displayQuestion,
                    userName: currentUser ? currentUser.ism : 'Друг',
                    history: chatHistory,
                    attachment: currentAttachment,
                    mode: document.getElementById('ai-mode') ? document.getElementById('ai-mode').value : 'friend'
                })
            });
            const data = await res.json();
            typeWriter(thinkingDiv, data.reply, 12);

            chatHistory.push({ role: 'model', text: data.reply });
            if (chatHistory.length > 10) chatHistory.shift();
        } catch (e) {
            thinkingDiv.innerHTML = 'Ошибка связи с сервером 😅';
        }

        inputElement.value = "";
        inputElement.focus();
        container.scrollTop = container.scrollHeight;
        return;
    }


    if (answer === "") {
        answer = "Хм, запутался в словах 😅 Попробуй спросить иначе!";
    }

    setTimeout(() => {
        const aiDiv = document.createElement('div');
        aiDiv.className = 'message ai';
        container.appendChild(aiDiv);
        typeWriter(aiDiv, answer, 18);
    }, 400);

    inputElement.value = "";
    inputElement.focus();
    container.scrollTop = container.scrollHeight;
}

function checkWord(userText, myWord) {
    return userText.includes(myWord);
}

function typeWriter(element, rawText, speed = 15) {
    // 1. Сначала находим блоки кода ```...``` и превращаем < и > в безопасный текст, чтобы браузер не рисовал реальные кнопки
    let codeBlocks = [];
    let processed = rawText.replace(/```(\w*)\n([\s\(\S\)]*?)```/g, (match, lang, code) => {
        let escapedCode = code
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        let label = lang ? lang.toUpperCase() : 'CODE';
        let blockHtml = `<div style="background:#0d0d17;border:1px solid #2b2b45;border-radius:8px;padding:10px;margin:8px 0;font-family:monospace;font-size:13px;overflow-x:auto;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;color:#6b6b8d;font-size:11px;"><span>${label}</span><button onclick="copyCodeBlock(this)" style="background:#1e1e32;color:#00d4ff;border:none;border-radius:4px;padding:2px 8px;cursor:pointer;font-size:11px;">📋 Копировать</button></div><pre style="margin:0;white-space:pre-wrap;color:#e2e8f0;">${escapedCode}</pre></div>`;
        codeBlocks.push(blockHtml);
        return `__CODE_BLOCK_${codeBlocks.length - 1}__`;
    });

    // 2. Обычный текст форматируем (**жирный**, *курсив*, переносы строк)
    let formatted = processed
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
        .replace(/\*(.*?)\*/g, '<i>$1</i>')
        .replace(/\n/g, '<br>');

    // 3. Возвращаем красивые карточки с кодом на место
    codeBlocks.forEach((block, idx) => {
        formatted = formatted.replace(`__CODE_BLOCK_${idx}__`, block);
    });

    element.innerHTML = '';
    let i = 0;

    function step() {
        if (i < formatted.length) {
            // Если встречается готовый блок кода — вставляем его целиком сразу
            if (formatted.startsWith('<div style="background:#0d0d17', i)) {
                let endBlock = formatted.indexOf('</pre></div>', i);
                if (endBlock !== -1) {
                    element.innerHTML += formatted.slice(i, endBlock + 12);
                    i = endBlock + 12;
                    const container = document.getElementById('messages');
                    container.scrollTop = container.scrollHeight;
                    setTimeout(step, speed);
                    return;
                }
            }
            // Если встречается обычный HTML-тег (<b>, <i>, <br>), вставляем его целиком
            if (formatted[i] === '<') {
                let closeIdx = formatted.indexOf('>', i);
                if (closeIdx !== -1) {
                    element.innerHTML += formatted.slice(i, closeIdx + 1);
                    i = closeIdx + 1;
                    setTimeout(step, speed);
                    return;
                }
            }
            element.innerHTML += formatted[i];
            i++;
            const container = document.getElementById('messages');
            container.scrollTop = container.scrollHeight;
            setTimeout(step, speed);
        }
    }
    step();
}

function copyCodeBlock(btn) {
    const codeText = btn.parentElement.nextElementSibling.innerText;
    navigator.clipboard.writeText(codeText);
    btn.innerText = '✅ Скопировано!';
    setTimeout(() => { btn.innerText = '📋 Копировать'; }, 2000);
}

let recognition = null;
let isRecording = false;
let manualStop = false;

function startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert('Твой браузер не поддерживает голосовой ввод 😅 Попробуй Google Chrome или Edge!');
        return;
    }

    const micBtn = document.getElementById('mic-btn');
    const input = document.getElementById('question');

    // Если запись уже идёт — останавливаем вручную при повторном клике
    if (isRecording && recognition) {
        manualStop = true;
        recognition.stop();
        return;
    }

    manualStop = false;
    recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.continuous = true;     // Не выключаться при паузах в речи!
    recognition.interimResults = true;

    let savedBeforeVoice = input.value ? input.value + ' ' : '';

    recognition.onstart = () => {
        isRecording = true;
        micBtn.classList.add('recording');
        input.placeholder = 'Слушаю... Нажми 🎤 чтобы остановить';
    };

    recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
        }
        input.value = savedBeforeVoice + transcript;
    };

    recognition.onerror = () => {
        isRecording = false;
        micBtn.classList.remove('recording');
        input.placeholder = 'Спросить у Wakii AI...';
    };

    recognition.onend = () => {
        // Если браузер сам прервал запись по таймауту, а ты не нажимал стоп — перезапускаем!
        if (!manualStop && isRecording) {
            savedBeforeVoice = input.value ? input.value + ' ' : '';
            try { recognition.start(); } catch (e) {}
            return;
        }
        isRecording = false;
        micBtn.classList.remove('recording');
        input.placeholder = 'Спросить у Wakii AI...';
        input.focus();
    };

    recognition.start();
}

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    processAttachedFile(file);
    event.target.value = '';
}

function processAttachedFile(file) {
    if (file.size > 8 * 1024 * 1024) {
        alert('Файл слишком большой! Максимум 8 МБ 😅');
        return;
    }

    const isImage = file.type.startsWith('image/');
    const reader = new FileReader();

    reader.onload = (e) => {
        attachedFile = {
            name: file.name || 'Скриншот.png',
            mimeType: file.type || 'text/plain',
            data: e.target.result,
            isImage: isImage
        };
        renderPreviewBar();
    };

    if (isImage) {
        reader.readAsDataURL(file);
    } else {
        reader.readAsText(file);
    }
}

function renderPreviewBar() {
    const bar = document.getElementById('file-preview-bar');
    if (!attachedFile) {
        bar.classList.add('hidden');
        bar.innerHTML = '';
        return;
    }
    bar.classList.remove('hidden');
    if (attachedFile.isImage) {
        bar.innerHTML = `<img src="${attachedFile.data}"><span>🖼️ ${attachedFile.name}</span><button class="remove-file-btn" onclick="clearAttachment()">✖</button>`;
    } else {
        bar.innerHTML = `<span>📄 ${attachedFile.name}</span><button class="remove-file-btn" onclick="clearAttachment()">✖</button>`;
    }
}

function clearAttachment() {
    attachedFile = null;
    renderPreviewBar();
}

// Поддержка вставки скриншота через Ctrl + V
window.addEventListener('paste', (e) => {
    if (!e.clipboardData || !e.clipboardData.items) return;
    for (let item of e.clipboardData.items) {
        if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) processAttachedFile(file);
            break;
        }
    }
});

