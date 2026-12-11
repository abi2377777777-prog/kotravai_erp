from typing import Dict, List
from .schemas import (
    BilingualText,
    CostPredictionRequest,
    ProductionSuggestionRequest,
    ProfitLossRequest,
)


CLUSTER_TIPS: Dict[str, BilingualText] = {
    "pottery": BilingualText(
        en="Optimize kiln firing load density by batching greenware together to reduce firing fuel cost per pot.",
        ta="ஒரு பானைக்கான சூளை எரிபொருள் செலவைக் குறைக்க, பச்சை மண்பாண்டங்களை ஒன்றாகச் சேர்த்து சூளையில் அடுக்கி சுடவும்.",
    ),
    "weaving": BilingualText(
        en="Consolidate dye bath schedules across similar yarn shades to cut chemical waste and water heating load.",
        ta="சாயக் கழிவுகளையும் எரிபொருள் செலவையும் குறைக்க ஒரே நிற நூல்களுக்கு ஒன்றாக சாயமிடவும்.",
    ),
    "foods": BilingualText(
        en="Prioritize FIFO dispatch for batches nearing expiry and utilize solar drying during peak midday hours.",
        ta="காலாவதி தேதி நெருங்கும் உணவுத் தொகுதிகளை முதலில் விற்பனை செய்து, நண்பகல் வெயிலில் உலர்த்தலைப் பயன்படுத்தவும்.",
    ),
    "woodworks": BilingualText(
        en="Batch-cut standard timber dimensions to minimize offcut wastage and reuse sawdust for packaging cushioning.",
        ta="மரக் கழிவுகளைக் குறைக்க நிலையான அளவுகளில் வெட்டி, மரத்தூளை பேக்கிங் பாதுகாப்புப் பொருளாகப் பயன்படுத்தவும்.",
    ),
}


def analyze_profit_loss(req: ProfitLossRequest) -> dict:
    raw_cost = float(req.overrides.get("rawMaterialCost", req.rawMaterialCost))
    load_cost = float(req.overrides.get("loadResourceCost", req.loadResourceCost))
    wage_cost = float(req.overrides.get("totalWages", req.totalWages))
    revenue = float(req.overrides.get("totalRevenue", req.totalRevenue))

    total_expenses = round(raw_cost + load_cost + wage_cost, 2)
    net_profit = round(revenue - total_expenses, 2)
    margin_pct = round((net_profit / revenue) * 100, 2) if revenue > 0 else 0.0
    sell_through_pct = round((req.totalSold / req.totalProduced) * 100, 2) if req.totalProduced > 0 else 0.0

    cost_shares = {
        "rawMaterialPercent": round((raw_cost / total_expenses) * 100, 2) if total_expenses > 0 else 0.0,
        "loadResourcePercent": round((load_cost / total_expenses) * 100, 2) if total_expenses > 0 else 0.0,
        "laborWagePercent": round((wage_cost / total_expenses) * 100, 2) if total_expenses > 0 else 0.0,
    }

    recommendations: List[dict] = []

    if net_profit < 0:
        recommendations.append(
            {
                "priority": "high",
                "en": f"Cluster is currently at a net loss of INR {abs(net_profit):,.2f}. Focus on raising sell-through ({sell_through_pct}%) and reviewing unit pricing.",
                "ta": f"கிளஸ்டர் தற்போது ₹{abs(net_profit):,.2f} நிகர நட்டத்தில் உள்ளது. விற்பனை விகிதத்தை ({sell_through_pct}%) உயர்த்தி, அலகு விலையை மறுபரிசீலனை செய்யவும்.",
            }
        )
    else:
        recommendations.append(
            {
                "priority": "info",
                "en": f"Cluster is profitable with net profit of INR {net_profit:,.2f} ({margin_pct}% margin).",
                "ta": f"கிளஸ்டர் ₹{net_profit:,.2f} நிகர லாபத்துடன் ({margin_pct}% லாப விகிதம்) செயல்படுகிறது.",
            }
        )

    if req.defectRatePercent > 5.0:
        recommendations.append(
            {
                "priority": "high",
                "en": f"Quality defect rate is {req.defectRatePercent}%, above the 5% sustainable threshold. Conduct mid-stage quality checks to recover lost margin.",
                "ta": f"தரக் குறைபாடு விகிதம் {req.defectRatePercent}% ஆக உள்ளது (அனுமதிக்கப்பட்ட 5% க்கு மேல்). நட்டத்தைத் தடுக்க இடைநிலைத் தரப் பரிசோதனை செய்யவும்.",
            }
        )

    if cost_shares["loadResourcePercent"] > 30.0:
        recommendations.append(
            {
                "priority": "medium",
                "en": f"Load/energy & transport costs account for {cost_shares['loadResourcePercent']}% of expenses. Consolidate firing/cooking/transport loads.",
                "ta": f"எரிபொருள் மற்றும் போக்குவரத்துச் செலவு மொத்தச் செலவில் {cost_shares['loadResourcePercent']}% ஆக உள்ளது. சுமைகளை ஒருங்கிணைக்கவும்.",
            }
        )

    if req.totalProduced > 0 and sell_through_pct < 70.0:
        unsold = max(0, req.totalProduced - req.totalSold)
        recommendations.append(
            {
                "priority": "medium",
                "en": f"{unsold:.0f} produced units remain unsold (sell-through {sell_through_pct}%). Bundle slow-moving inventory for direct customer promotions.",
                "ta": f"உற்பத்தி செய்யப்பட்ட {unsold:.0f} பொருட்கள் விற்கப்படாமல் உள்ளன (விற்பனை {sell_through_pct}%). வாடிக்கையாளர் சலுகை தொகுப்புகளாக விற்கவும்.",
            }
        )

    cluster_tip = CLUSTER_TIPS.get(req.clusterId)
    if cluster_tip:
        recommendations.append({"priority": "tip", "en": cluster_tip.en, "ta": cluster_tip.ta})

    summary = {
        "en": (
            f"{req.clusterNameEn or req.clusterId.title()} Cluster P&L: Revenue INR {revenue:,.2f}, "
            f"Expenses INR {total_expenses:,.2f}, Net {'Profit' if net_profit >= 0 else 'Loss'} INR {abs(net_profit):,.2f} ({margin_pct}%)."
        ),
        "ta": (
            f"{req.clusterNameTa or req.clusterId} கிளஸ்டர் லாப-நட்ட அறிக்கை: வருமானம் ₹{revenue:,.2f}, "
            f"செலவு ₹{total_expenses:,.2f}, நிகர {'லாபம்' if net_profit >= 0 else 'நட்டம்'} ₹{abs(net_profit):,.2f} ({margin_pct}%)."
        ),
    }

    return {
        "clusterId": req.clusterId,
        "status": "profit" if net_profit >= 0 else "loss",
        "metrics": {
            "totalRevenue": revenue,
            "totalExpenses": total_expenses,
            "netProfitLoss": net_profit,
            "profitMarginPercent": margin_pct,
            "sellThroughPercent": sell_through_pct,
            "defectRatePercent": req.defectRatePercent,
            "costShares": cost_shares,
        },
        "summary": summary,
        "recommendations": recommendations,
    }


def predict_cost_per_unit(req: CostPredictionRequest) -> dict:
    qty = req.plannedQuantity
    base_total_cost = req.materialCost + req.loadCost + req.laborCost
    raw_cpu = base_total_cost / qty

    # Blend with historical average cost per unit if available (weighted 70% current plan, 30% historical)
    hist_cpus = [b.costPerUnit for b in req.historicalBatches if b.costPerUnit > 0]
    hist_avg_cpu = sum(hist_cpus) / len(hist_cpus) if hist_cpus else raw_cpu
    predicted_cpu = round(0.75 * raw_cpu + 0.25 * hist_avg_cpu, 2) if hist_cpus else round(raw_cpu, 2)

    # Adjust for expected defect/wastage rate
    yield_factor = max(0.05, 1.0 - (req.expectedDefectRatePercent / 100.0))
    effective_salable_units = round(qty * yield_factor, 2)
    defect_adjusted_cpu = round(base_total_cost / effective_salable_units, 2)

    margin_factor = max(0.1, 1.0 - (req.targetMarginPercent / 100.0))
    recommended_selling_price = round(defect_adjusted_cpu / margin_factor, 2)

    # Fixed vs variable split: loadCost treated as semi-fixed batch cost
    variable_cost_per_unit = (req.materialCost + req.laborCost) / qty
    contribution = max(1.0, recommended_selling_price - variable_cost_per_unit)
    breakeven_units = round(req.loadCost / contribution, 1) if req.loadCost > 0 else 0.0

    analysis = {
        "en": (
            f"For {qty:.0f} planned units in {req.clusterNameEn or req.clusterId}, predicted cost per unit is "
            f"INR {predicted_cpu:,.2f} (INR {defect_adjusted_cpu:,.2f} after {req.expectedDefectRatePercent}% expected defects). "
            f"Recommended selling price for a {req.targetMarginPercent}% margin is INR {recommended_selling_price:,.2f}."
        ),
        "ta": (
            f"{req.clusterNameTa or req.clusterId} கிளஸ்டரில் திட்டமிட்ட {qty:.0f} அலகுகளுக்கு, கணிக்கப்பட்ட அலகுச் செலவு "
            f"₹{predicted_cpu:,.2f} ({req.expectedDefectRatePercent}% எதிர்பார்க்கப்படும் குறைபாட்டுக்குப் பிறகு ₹{defect_adjusted_cpu:,.2f}). "
            f"{req.targetMarginPercent}% லாபத்திற்கு பரிந்துரைக்கப்படும் விற்பனை விலை ₹{recommended_selling_price:,.2f}."
        ),
    }

    return {
        "clusterId": req.clusterId,
        "plannedQuantity": qty,
        "effectiveSalableUnits": effective_salable_units,
        "predictedCostPerUnit": predicted_cpu,
        "defectAdjustedCostPerUnit": defect_adjusted_cpu,
        "historicalAverageCostPerUnit": round(hist_avg_cpu, 2),
        "recommendedSellingPrice": recommended_selling_price,
        "targetMarginPercent": req.targetMarginPercent,
        "breakevenUnitsForLoadCost": breakeven_units,
        "analysis": analysis,
    }


def suggest_production(req: ProductionSuggestionRequest) -> dict:
    # Identify top-performing products by sell-through & margin from historical batches
    product_stats: Dict[str, dict] = {}
    for batch in req.historicalBatches:
        key = batch.productNameEn or "Standard Item"
        entry = product_stats.setdefault(
            key,
            {
                "productNameEn": batch.productNameEn,
                "productNameTa": batch.productNameTa or batch.productNameEn,
                "produced": 0.0,
                "sold": 0.0,
                "avgSellingPrice": 0.0,
                "avgCostPerUnit": 0.0,
                "count": 0,
            },
        )
        entry["produced"] += batch.quantityProduced
        entry["sold"] += batch.quantitySold
        entry["avgSellingPrice"] += batch.unitSellingPrice
        entry["avgCostPerUnit"] += batch.costPerUnit
        entry["count"] += 1

    ranked_products = []
    for stat in product_stats.values():
        c = max(1, stat["count"])
        avg_sp = stat["avgSellingPrice"] / c
        avg_cpu = stat["avgCostPerUnit"] / c
        sell_through = (stat["sold"] / stat["produced"]) if stat["produced"] > 0 else 0.5
        unit_margin = avg_sp - avg_cpu
        score = round((sell_through * 60) + (max(0, unit_margin) * 0.4), 2)
        suggested_next_qty = max(25, round((stat["sold"] / c) * 1.15)) if stat["sold"] > 0 else 50

        ranked_products.append(
            {
                "productNameEn": stat["productNameEn"],
                "productNameTa": stat["productNameTa"],
                "sellThroughRatePercent": round(sell_through * 100, 2),
                "estimatedUnitMargin": round(unit_margin, 2),
                "suggestedNextBatchQuantity": suggested_next_qty,
                "priorityScore": score,
            }
        )

    ranked_products.sort(key=lambda x: x["priorityScore"], reverse=True)

    suggestions = []
    if ranked_products:
        top = ranked_products[0]
        suggestions.append(
            {
                "en": f"Scale up '{top['productNameEn']}' to {top['suggestedNextBatchQuantity']} units next cycle (sell-through {top['sellThroughRatePercent']}%, margin INR {top['estimatedUnitMargin']:,.2f}/unit).",
                "ta": f"அடுத்த சுழற்சியில் '{top['productNameTa']}' உற்பத்தியை {top['suggestedNextBatchQuantity']} அலகுகளாக உயர்த்தவும் (விற்பனை {top['sellThroughRatePercent']}%, அலகு லாபம் ₹{top['estimatedUnitMargin']:,.2f}).",
            }
        )
    else:
        suggestions.append(
            {
                "en": "Start with a pilot batch of 50 units and record material, load, and labor costs to unlock historical demand ranking.",
                "ta": "தொடக்கமாக 50 அலகுகள் கொண்ட சோதனைத் தொகுதியை உற்பத்தி செய்து மூலப்பொருள், எரிபொருள் மற்றும் கூலி செலவுகளைப் பதிவு செய்யவும்.",
            }
        )

    if req.targetBudget and req.totalProduced > 0:
        avg_total_cost = req.rawMaterialCost + req.loadResourceCost + req.totalWages
        avg_cpu = avg_total_cost / req.totalProduced if avg_total_cost > 0 else 100.0
        affordable_units = max(1, int(req.targetBudget / max(1.0, avg_cpu)))
        suggestions.append(
            {
                "en": f"With a target budget of INR {req.targetBudget:,.2f}, optimal capacity is ~{affordable_units} units at current cost structure.",
                "ta": f"₹{req.targetBudget:,.2f} இலக்கு பட்ஜெட்டில், தற்போதைய செலவு அமைப்பில் சுமார் {affordable_units} அலகுகள் உற்பத்தி செய்யலாம்.",
            }
        )

    tip = CLUSTER_TIPS.get(req.clusterId)
    if tip:
        suggestions.append({"en": tip.en, "ta": tip.ta})

    headline = {
        "en": f"Production optimization plan generated for {req.clusterNameEn or req.clusterId} cluster.",
        "ta": f"{req.clusterNameTa or req.clusterId} கிளஸ்டருக்கான உற்பத்தி மேம்பாட்டுப் பரிந்துரைகள் தயார்.",
    }

    return {
        "clusterId": req.clusterId,
        "headline": headline,
        "rankedProducts": ranked_products[:5],
        "suggestions": suggestions,
    }
