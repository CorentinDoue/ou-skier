#!/bin/bash

# This script runs TypeScript type checking in all three TypeScript contexts:
# 1. Root context (infra + src folders)
# 2. Shared package
# 3. Frontend package
#
# It also filters out errors from .sst files which may have type issues that are not relevant to the main project.
# They can't be treated as external libraries and if they are excluded the project types are broken.
# cf https://github.com/sst/sst/issues/5890 or https://github.com/sst/sst/issues/5731#issuecomment-2832457883

has_errors=0
all_output=""

# Function to run tsc and filter .sst errors
run_tsc_check() {
  local context_name=$1
  local tsc_command=$2

  echo "🔍 Checking types in $context_name..."

  # Run tsc and capture both stdout and stderr to a temp file
  temp_file=$(mktemp)
  eval "$tsc_command" > "$temp_file" 2>&1
  local tsc_exit_code=$?

  # Filter out .sst errors using awk
  # This script will skip lines starting with .sst/ and their continuation lines
  filtered_output=$(awk '
    /^\.sst\// {
      skip = 1
      next
    }
    /^[^ ]/ {
      skip = 0
    }
    !skip {
      print
    }
  ' "$temp_file")

  # Clean up temp file
  rm "$temp_file"

  # Check if there are any remaining errors (excluding empty lines)
  if [ -n "$(echo "$filtered_output" | tr -d '[:space:]')" ]; then
    echo "❌ Type errors found in $context_name:"
    echo "$filtered_output"
    echo ""
    all_output="${all_output}=== $context_name ===\n${filtered_output}\n\n"
    has_errors=1
  else
    echo "✅ No type errors in $context_name"
    echo ""
  fi
}

# Check root context (infra + src)
run_tsc_check "root (infra + src)" "tsc --noEmit"

# Check shared package
run_tsc_check "shared" "tsc --project shared/tsconfig.json --noEmit"

# Check frontend package
run_tsc_check "frontend" "tsc --project frontend/tsconfig.app.json --noEmit"

# Exit with error if any context had errors
if [ $has_errors -eq 1 ]; then
  exit 1
else
  echo "🎉 All TypeScript checks passed!"
  exit 0
fi

