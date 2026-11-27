const express = require("express");
const cors = require("cors");
const Stripe = require("stripe");

const app = express();
app.use(cors());
app.use(express.json());

// 🔑 COLE SUA CHAVE AQUI (sk_test_...)
const stripe = Stripe("sk_test_SUA_CHAVE_AQUI");

// Health check
app.get("/health", (req,res)=> res.json({ok:true}));

// Testar cartão
app.post("/test", async (req,res) => {
  const { number, exp_month, exp_year, cvc } = req.body;

  try {
    // Cria PaymentMethod usando Stripe (valida cartão real)
    const pm = await stripe.paymentMethods.create({
      type: "card",
      card: { number: number.replace(/\s/g,""), exp_month, exp_year, cvc }
    });

    // Cria um PaymentIntent de teste (R$ 1)
    const pi = await stripe.paymentIntents.create({
      amount: 100,
      currency: "brl",
      payment_method: pm.id,
      confirm: true,
      automatic_payment_methods: { enabled: true, allow_redirects: "never" }
    });

    if(pi.status === "succeeded") return res.json({ status: "aprovado" });
    if(pi.status === "requires_action") return res.json({ status: "card3d" });
    return res.json({ status: "rejeitado" });

  } catch(err){
    const code = err.code || "";
    const decline = err.decline_code || err.raw?.decline_code || "";

    if(code === "authentication_required" || decline === "authentication_required"){
      return res.json({ status: "card3d" });
    }
    if(code === "incorrect_cvc" || code === "expired_card" || code === "card_declined"){
      return res.json({ status: "rejeitado" });
    }
    if(err.type === "StripeInvalidRequestError"){
      return res.json({ status: "rejeitado" });
    }
    return res.json({ status: "rejeitado", error: err.message });
  }
});

app.listen(3001, ()=> console.log("🚀 NEXUS PAY backend na porta 3001"));
