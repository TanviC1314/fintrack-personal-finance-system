package com.fintrack.common.dto;

import java.util.UUID;

/** How many rows of one kind point at a category: used to say whether a category is still in use. */
public record CategoryUseCount(UUID categoryId, long total) {
}
