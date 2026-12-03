package com.fintrack.account.dto;

import java.util.List;

/** Daily closing balances for one account over a window of days. */
public record BalanceHistoryResponse(String currency, List<BalanceHistoryPoint> points) {
}
