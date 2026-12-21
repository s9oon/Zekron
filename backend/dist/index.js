import "dotenv/config";
import express from "express";
import { Alpaca } from "@alpacahq/alpaca-trade-api";
import router from "./router.js";
// ---------- Alpaca ----------
const alpaca = new Alpaca({
    keyId: process.env.APCA_API_KEY_ID,
    secret: process.env.APCA_API_SECRET_KEY,
    paper: true, // default; set false for live trading
});
const account = await alpaca.trading.account.getAccount();
const price = await alpaca.marketData.getLatestPrice("AAPL");
console.log("AAPL:", price);
const bars = alpaca.marketData.stockStream({ feed: "iex" });
bars.onBar((b) => console.log(b.symbol, b.close));
bars.onConnect(() => bars.subscribeForBars(["AAPL", "MSFT"]));
bars.connect();
// ---------- Server ----------
const app = express();
const port = 3000;
app.use(express.json());
app.use(router);
app.listen(port, () => {
    console.log(`Zekron listening on http://localhost:${port}`);
});
//# sourceMappingURL=index.js.map