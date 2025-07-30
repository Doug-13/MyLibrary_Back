require('dotenv').config();
const mongoose = require('mongoose');

async function connectToDatabase() {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log("🟢 Conectado ao MongoDB Atlas com sucesso!");
    } catch (error) {
        console.error("🔴 Erro ao conectar ao MongoDB Atlas:", error);
    }
}

module.exports = connectToDatabase;
