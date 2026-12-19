package com.fintrack.dashboard.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Where one month's money went, largest category first, with each category set against the month before.
 *
 * @param categories uncategorised spending appears as one entry with a null id
 * @param previousMonth the month the comparison figures come from, as yyyy-MM
 */
public record CategorySpendingReport(String currency, String month, BigDecimal totalSpent, String previousMonth,
                                     List<Entry> categories) {

    /**
     * One category's spending this month and the month before. A category that was only spent on in the
     * earlier month has no entry here, because this report lists what the chosen month's money went on.
     *
     * @param percentage share of the month's total spending, one decimal place
     * @param previousAmount the same category's spending in {@code previousMonth}, zero when there was none
     * @param change {@code amount} minus {@code previousAmount}: positive means more was spent this month
     */
    public record Entry(UUID categoryId, String categoryName, BigDecimal amount, BigDecimal percentage,
                        BigDecimal previousAmount, BigDecimal change) {
    }
}
