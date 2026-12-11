from fastapi import FastAPI
from .schemas import (
    BatchTranslateRequest,
    CostPredictionRequest,
    ProductionSuggestionRequest,
    ProfitLossRequest,
    TranslateRequest,
)
from .analyzer import (
    analyze_profit_loss,
    predict_cost_per_unit,
    suggest_production,
)
from .translator import translate_text

app = FastAPI(
    title="Kottravai ERP - AI Decision Microservice",
    version="1.0.0",
    description="Bilingual (English + Tamil) AI decision support for village-level artisan clusters.",
)


@app.get("/health")
def health_check():
    return {
        "success": True,
        "service": "kottravai-ai-service",
        "languages": ["en", "ta"],
    }


@app.post("/ai/profit-loss-analysis")
def profit_loss_endpoint(payload: ProfitLossRequest):
    return analyze_profit_loss(payload)


@app.post("/ai/cost-per-unit-prediction")
def cost_prediction_endpoint(payload: CostPredictionRequest):
    return predict_cost_per_unit(payload)


@app.post("/ai/production-suggestions")
def production_suggestions_endpoint(payload: ProductionSuggestionRequest):
    return suggest_production(payload)


@app.post("/ai/translate")
def translate_endpoint(payload: TranslateRequest):
    translated, method = translate_text(payload.text, payload.sourceLang, payload.targetLang)
    return {
        "originalText": payload.text,
        "translatedText": translated,
        "sourceLang": payload.sourceLang,
        "targetLang": payload.targetLang,
        "method": method,
        "translationStatus": "completed",
    }


@app.post("/ai/translate-batch")
def translate_batch_endpoint(payload: BatchTranslateRequest):
    results = []
    for item in payload.texts:
        translated, method = translate_text(item, payload.sourceLang, payload.targetLang)
        results.append({
            "originalText": item,
            "translatedText": translated,
            "method": method,
        })
    return {
        "sourceLang": payload.sourceLang,
        "targetLang": payload.targetLang,
        "translationStatus": "completed",
        "results": results,
    }
