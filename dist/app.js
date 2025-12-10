"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express = require("express");
const app = express();
const cors = require('cors');
app.use(express.json());
app.use(cors({
    origin: 'http://192.168.150.62:3000/',
}));
exports.default = app;
//# sourceMappingURL=app.js.map