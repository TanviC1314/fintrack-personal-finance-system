package com.fintrack.category.dto;

import com.fintrack.category.entity.Category;

/** A category and how many of the owner's transactions and budgets point at it. */
public record CategoryWithUsage(Category category, long transactionCount, long budgetCount) {
}
