import express, { response } from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import { text } from 'stream/consumers'
import { GoogleGenAI } from '@google/genai'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

app.use(express.json({ limit: '10mb' }))
app.use(express.static(path.join(__dirname, 'public')))

// Пользователи (Админ ID: 1, пароль: admin123)
const users = [
  { id: 1, ism: 'Abdu', yoshi: 13, parol: 'admin123', role: 'admin' },
  { id: 2, ism: 'Super Admin', yoshi: 99, parol: 'super123', role: 'admin' },
]


const aiLogs = []

app.post('/api/chat', async (req, res) => {
  const { question, userName, history, attachment, mode } = req.body

  if (!process.env.GEMINI_API_KEY) {
    return res.json({ reply: 'Ключ GEMINI_API_KEY ещё не добавлен в настройки Render 🔑' })
  }

  const personalities = {
    friend: 'Ты — дружелюбный, весёлый ИИ-друг и напарник по программированию Wakii AI. Общайся на "ты", шути, используй эмодзи и поддерживай беседу.',
    jarvis: 'Ты — высокотехнологичный искусственный интеллект ДЖАРВИС (как у Тони Старка). Обращайся к пользователю исключительно на "вы" и называй "сэр" (или "Создатель", если это Abdu). Говори вежливо, технологично, с лёгкой британской иронией.',
    teacher: 'Ты — терпеливый и мудрый репетитор Wakii AI. Не давай готовый ответ сразу, а объясняй тему по шагам простыми словами с понятными примерами, чтобы ученик сам во всём разобрался.',
    short: 'Ты — максимально лаконичный ассистент Wakii AI. Отвечай строго по сути в 1–3 предложения или давай только готовый код. Никаких приветствий, воды и лишних эмодзи.'
  }

  const chosenStyle = personalities[mode] || personalities.friend

  const dialogContext = Array.isArray(history)
    ? history.map(m => `${m.role === 'user' ? (userName || 'Пользователь') : 'Wakii AI'}: ${m.text}`).join('\n')
    : ''

  let promptText = `${chosenStyle} Твой создатель — Abdu. Сейчас тебе пишет: ${userName || 'Друг'}.\n\nИстория переписки:\n${dialogContext}\n\nНовое сообщение от пользователя: ${question}`

  // Формируем содержимое для Gemini (текст + картинка или текст файла)
  let contentsPayload = []

  if (attachment) {
    if (attachment.isImage && attachment.data) {
      // Вырезаем заголовок "data:image/png;base64," и оставляем чистый Base64
      const base64Data = attachment.data.split(',')[1]
      contentsPayload.push({
        inlineData: {
          mimeType: attachment.mimeType || 'image/png',
          data: base64Data
        }
      })
      promptText += '\nПользователь прикрепил изображение. Внимательно рассмотри его и ответь на вопрос.'
    } else if (!attachment.isImage && attachment.data) {
      promptText += `\n\nПользователь прикрепил файл "${attachment.name}" со следующим содержимым:\n\`\`\`\n${attachment.data}\n\`\`\`\nПроанализируй этот файл и ответь на вопрос.`
    }
  }

  contentsPayload.push(promptText)

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: contentsPayload
    })

    const reply = response.text
    if (!reply) {
      return res.json({ reply: 'Нейросеть не смогла сформулировать ответ на этот вопрос 🤔' })
    }
    res.json({ reply })
  } catch (err) {
    console.error(err)
    if (err.message && err.message.includes('429')) {
      return res.json({ reply: 'Слишком много вопросов подряд! Подожди 30 секунд и спроси снова ⏳' })
    }
    res.status(500).json({ reply: 'Ошибка Gemini: ' + err.message })
  }
})



// 2. ВХОД
app.post('/login', (req, res) => {
  const { id, parol } = req.body
  const user = users.find(u => u.id === Number(id) && u.parol === parol)
  if (!user) return res.status(401).json({ message: 'Неверный ID или пароль!' })
  res.json({ message: 'Добро пожаловать!', user })
})

// 3. ЛОГИ ВОПРОСОВ
app.post('/api/log', (req, res) => {
  const { userName, userId, question } = req.body
  aiLogs.unshift({ userName, userId, question, time: new Date().toLocaleTimeString() })
  res.json({ status: 'ok' })
})

// 4. УМНЫЙ ОТВЕТ ЧЕРЕЗ API-КЛЮЧ (GROQ)
app.post('/api/chat', async (req, res) => {
  const { question, userName } = req.body
  const apiKey = process.env.GROQ_API_KEY

  if (!apiKey) {
    return res.json({ reply: 'API-ключ ещё не добавлен в настройки сервера Render 🔑' })
  }

  try {
    const response = await fetch('https://groq.com', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: `Ты — дружелюбный и умный ассистент Wakii AI. Отвечай кратко, по делу и с эмодзи. Пользователя зовут ${userName || 'Друг'}.`
          },
          { role: 'user', content: question }
        ]
      })
    })

    const data = await response.json()
    const reply = data.choices?.[0]?.message?.content || 'Не удалось получить ответ от ИИ 😅'
    res.json({ reply })
  } catch (err) {
    res.status(500).json({ reply: 'Ошибка соединения с нейросетью 🔌' })
  }
})

// 5. АДМИН-ПАНЕЛЬ
app.get('/admin/data', (req, res) => {
  res.json({ users, aiLogs })
})

app.delete('/admin/users/:id', (req, res) => {
  const id = Number(req.params.id)
  const targetUser = users.find(u => u.id === id)
  if (!targetUser) return res.status(404).json({ message: 'Не найден!' })
  if (targetUser.role === 'admin') return res.status(403).json({ message: 'Админа удалить нельзя!' })

  const index = users.findIndex(u => u.id === id)
  users.splice(index, 1)
  res.json({ message: 'Удалено!' })
})





app.post('/api/chat', async (req, res) => {
  const { question, userName } = req.body
  const apiKey = process.env.GEMINI_API_KEY

  if (!apiKey) {
    return res.json({ reply: 'Ключ GEMINI_API_KEY ещё не добавлен в настройки Render 🔑' })
  }

  const host = 'https://googleapis.com'
  const path = '/v1beta/models/gemini-2.5-flash:generateContent?key='
  const url = host + path + apiKey

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Ты — ассистент Wakii AI. Отвечай кратко и с эмодзи. Имя: ' + (userName || 'Друг') + '. Вопрос: ' + question
              }
            ]
          }
        ]
      })
    })

    const data = await response.json()
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Не удалось получить ответ от Gemini 😅'
    res.json({ reply })
  } catch (err) {
    res.status(500).json({ reply: 'Ошибка соединения с Gemini 🔌' })
  }
})

const PORT = process.env.PORT || 4000
app.listen(PORT, '0.0.0.0', () => console.log(`Wakii AI запущен --> http://localhost:${PORT}`))


