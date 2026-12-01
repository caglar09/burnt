# Native overlay test identifiers

V2 showDialog/showToast support optional testID, testIDPrefix and testIDs.
Explicit IDs override generated IDs; generated IDs are based on stable field/action IDs, not indices.
Dialog element keys: title, message, icon, content, backdrop, scrollContainer, separator, watermark.
Field element keys: label, error. Action element key: loadingIndicator.
Toast element keys: title, message, icon, content.
Confirm/prompt also accept confirmButton/cancelButton and prompt input/inputError.
Toast testIDs patches merge with existing IDs.
Identifiers are distinct from accessibilityLabel and business IDs.

iOS uses accessibilityIdentifier; Android uses node resource names and view tags.
Actual hierarchy exposure, screen reader behavior, and automation selectors require device verification.
Legacy toast/alert, independent button label and field container identifiers are not yet implemented.
