from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert "ta" in body["languages"]


def test_profit_loss_analysis_bilingual():
    res = client.post(
        "/ai/profit-loss-analysis",
        json={
            "clusterId": "pottery",
            "clusterNameEn": "Pottery",
            "clusterNameTa": "மண்பாண்டம்",
            "rawMaterialCost": 4000,
            "loadResourceCost": 2500,
            "totalWages": 3500,
            "totalRevenue": 15000,
            "totalProduced": 200,
            "totalSold": 160,
            "defectRatePercent": 6.5,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "profit"
    assert data["metrics"]["netProfitLoss"] == 5000.0
    assert data["summary"]["en"]
    assert data["summary"]["ta"]
    assert len(data["recommendations"]) >= 2
    assert all("en" in r and "ta" in r for r in data["recommendations"])


def test_cost_per_unit_prediction_bilingual():
    res = client.post(
        "/ai/cost-per-unit-prediction",
        json={
            "clusterId": "weaving",
            "clusterNameEn": "Weaving",
            "clusterNameTa": "நெசவு",
            "plannedQuantity": 100,
            "materialCost": 12000,
            "loadCost": 2000,
            "laborCost": 8000,
            "expectedDefectRatePercent": 5,
            "targetMarginPercent": 20,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["predictedCostPerUnit"] == 220.0
    assert data["defectAdjustedCostPerUnit"] > 220.0
    assert data["recommendedSellingPrice"] > data["defectAdjustedCostPerUnit"]
    assert data["analysis"]["en"]
    assert data["analysis"]["ta"]


def test_production_suggestions_bilingual():
    res = client.post(
        "/ai/production-suggestions",
        json={
            "clusterId": "foods",
            "clusterNameEn": "Rural Homemade Foods",
            "clusterNameTa": "கிராமப்புற வீட்டு உணவுகள்",
            "rawMaterialCost": 5000,
            "loadResourceCost": 1000,
            "totalWages": 2000,
            "totalProduced": 200,
            "targetBudget": 10000,
            "historicalBatches": [
                {
                    "productNameEn": "Millet Laddu Pack",
                    "productNameTa": "சிறுதானிய லட்டு பொட்டலம்",
                    "quantityProduced": 100,
                    "quantitySold": 92,
                    "costPerUnit": 45,
                    "unitSellingPrice": 80,
                }
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["headline"]["en"]
    assert data["headline"]["ta"]
    assert len(data["rankedProducts"]) == 1
    assert len(data["suggestions"]) >= 2


def test_translate_en_to_ta_and_ta_to_en():
    r1 = client.post(
        "/ai/translate",
        json={"text": "Cotton Saree", "sourceLang": "en", "targetLang": "ta"},
    )
    assert r1.status_code == 200
    assert r1.json()["translatedText"] == "பருத்திப் புடவை"

    r2 = client.post(
        "/ai/translate",
        json={"text": "மண் பானை", "sourceLang": "ta", "targetLang": "en"},
    )
    assert r2.status_code == 200
    assert r2.json()["translatedText"] == "Clay Pot"
