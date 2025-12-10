const express = require("express")
// //Instancia o express na variável app
const app = express();
const cors = require('cors');

//para o express utilizar o json
app.use(express.json());


app.use(cors({
    // origin:'http://10.10.20.138:3000',
       origin:'http://192.168.150.62:3000/',
}))




export default app;


