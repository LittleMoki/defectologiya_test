import fs from "fs";
import { Bot } from "grammy";

const bot = new Bot("8476758130:AAH24tyq9QPMGMH1PF69RVoOrj-bo_2GBL8");

// --- 1️⃣ Загружаем тесты из JSON ---
const tests = JSON.parse(fs.readFileSync("tests.json", "utf8"));
console.log(`✅ Загружено ${tests.length} тестов из tests.json`);

// --- 2️⃣ Состояние пользователей ---
const userState = new Map();

// --- 3️⃣ Вспомогательные функции ---
function escapeHTML(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function shuffleArray(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// --- 4️⃣ Команда /start ---
bot.command("start", async (ctx) => {
    await ctx.reply(
        "👋 Salom! Bu bot sizga testlarni yechishda yordam beradi.\n\nBoshlash uchun tugmani bosing ⬇️",
        {
            reply_markup: {
                inline_keyboard: [[{ text: "🎯 Boshlash test", callback_data: "start_quiz" }]],
            },
        }
    );
});

// --- 5️⃣ Запуск квиза ---
async function startQuiz(ctx) {
    const shuffled = tests.sort(() => Math.random() - 0.5).slice(0, 10);
    userState.set(ctx.chat.id, {
        questions: shuffled,
        current: 0,
        correct: 0,
        answers: [],
    });
    await sendQuestion(ctx, shuffled[0]);
}

// --- 6️⃣ Отправка вопроса ---
async function sendQuestion(ctx, q) {
    const letters = ["A", "B", "C", "D", "E"];
    const shuffledOptions = shuffleArray(q.options);

    q.shuffledOptions = shuffledOptions;
    q.correctIndex = shuffledOptions.indexOf(q.correct);

    let message = `🧠 <b>${escapeHTML(q.question)}</b>\n\n`;
    shuffledOptions.forEach((opt, i) => {
        message += `${letters[i]}) ${escapeHTML(opt)}\n`;
    });

    const buttons = shuffledOptions.map((_, i) => [
        { text: letters[i], callback_data: String(i) },
    ]);

    await ctx.reply(message, {
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: buttons },
    });
}

// --- 7️⃣ Обработка callback кнопок ---
bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data;

    // если нажали "Boshlash test"
    if (data === "start_quiz") {
        await ctx.answerCallbackQuery();
        await startQuiz(ctx);
        return;
    }

    // если это ответ на вопрос
    const state = userState.get(ctx.chat.id);
    if (!state) return ctx.reply("Boshlash uchun /start ni bosing");

    const answerIndex = Number(data);
    const q = state.questions[state.current];
    const chosen = q.shuffledOptions[answerIndex];
    const isCorrect = chosen === q.correct;

    state.answers.push({
        question: q.question,
        chosen,
        correct: q.correct,
        isCorrect,
    });

    if (isCorrect) {
        state.correct++;
        await ctx.reply(`✅ <b>To‘g‘ri!</b>\nJavob: ${escapeHTML(chosen)}`, {
            parse_mode: "HTML",
        });
    } else {
        await ctx.reply(
            `❌ <b>Noto‘g‘ri!</b>\nSizning javobingiz: ${escapeHTML(
                chosen
            )}\nTo‘g‘ri javob: ${escapeHTML(q.correct)}`,
            { parse_mode: "HTML" }
        );
    }

    state.current++;

    if (state.current < state.questions.length) {
        await sendQuestion(ctx, state.questions[state.current]);
    } else {
        // результат и кнопка перезапуска
        let resultMsg = `📊 <b>Natija:</b> ${state.correct}/${state.questions.length}\n\n<b>📋 Tafsilotlar:</b>\n\n`;

        state.answers.forEach((ans, i) => {
            resultMsg += `${i + 1}) ${escapeHTML(ans.question)}\n`;
            if (ans.isCorrect) {
                resultMsg += `✅ To‘g‘ri: ${escapeHTML(ans.correct)}\n\n`;
            } else {
                resultMsg += `❌ Siz: ${escapeHTML(
                    ans.chosen
                )}\n✅ To‘g‘ri: ${escapeHTML(ans.correct)}\n\n`;
            }
        });

        const MAX_LENGTH = 4000;
        if (resultMsg.length > MAX_LENGTH) resultMsg = resultMsg.slice(0, MAX_LENGTH - 3) + "...";

        await ctx.reply(resultMsg, {
            parse_mode: "HTML",
            reply_markup: {
                inline_keyboard: [[{ text: "🔁 Qayta boshlash", callback_data: "start_quiz" }]],
            },
        });

        userState.delete(ctx.chat.id);
    }
});

// --- 8️⃣ Ошибки ---
bot.catch((err) => {
    const ctx = err.ctx;
    console.error(`❌ Xatolik yuz berdi update ${ctx.update.update_id}:`);
    console.error(err.error?.description || err);
});

// --- 9️⃣ Запуск ---
bot.start();
console.log("🤖 Bot ishlayapti...");
