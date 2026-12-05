package com.fintrack.budget.dto;

import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;

/** @param month the month to fill, as yyyy-MM; budgets are copied from the month before it */
public record CopyBudgetsRequest(

        @NotNull(message = "Month is required")
        YearMonth month) {
}
