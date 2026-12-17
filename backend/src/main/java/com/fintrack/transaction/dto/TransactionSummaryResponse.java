package com.fintrack.transaction.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Totals for every transaction a search matches, not only the page being shown.
 *
 * @param count  how many transactions match, across all currencies
 * @param totals one entry per account currency, in alphabetical order; currencies are never added together
 */
public record TransactionSummaryResponse(long count, List<CurrencyTotals> totals) {

    /**
     * @param currency the ISO code of the accounts these totals belong to
     * @param count    how many matching transactions are in this currency
     * @param moneyIn  total of the matching transactions that add money (income and transfers in)
     * @param moneyOut total of the matching transactions that take money out (expenses and transfers out)
     * @param net      {@code moneyIn} less {@code moneyOut}
     */
    public record CurrencyTotals(String currency, long count, BigDecimal moneyIn, BigDecimal moneyOut, BigDecimal net) {
    }
}
