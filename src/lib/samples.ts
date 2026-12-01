import type { SupportedLanguage } from "./types";

export interface SampleBug {
  id: string;
  label: string;
  shortTitle: string;
  language: SupportedLanguage;
  sourceCode: string;
  errorLog: string;
}

export const SAMPLE_BUGS: SampleBug[] = [
  {
    id: "python-recursion-index",
    label: "Python: Recursion & Index Bug",
    shortTitle: "Python Recursion",
    language: "Python",
    sourceCode: `def find_max_score(scores, index=0):
    # Recursively find the highest score in a non-empty list
    if index == len(scores):
        return scores[index]

    best_rest = find_max_score(scores, index + 1)
    if scores[index] > best_rest:
        return scores[index]
    return best_rest


print(find_max_score([42, 87, 65, 91, 73]))`,
    errorLog: `Traceback (most recent call last):
  File "scores.py", line 12, in <module>
    print(find_max_score([42, 87, 65, 91, 73]))
  File "scores.py", line 6, in find_max_score
    best_rest = find_max_score(scores, index + 1)
  File "scores.py", line 6, in find_max_score
    best_rest = find_max_score(scores, index + 1)
  ...
  File "scores.py", line 4, in find_max_score
    return scores[index]
IndexError: list index out of range`,
  },
  {
    id: "js-async-closure",
    label: "JavaScript: Async & Closure Bug",
    shortTitle: "JS Async/Closure",
    language: "JavaScript",
    sourceCode: `function scheduleNotifications(users) {
  const scheduled = [];

  for (var i = 0; i < users.length; i++) {
    setTimeout(function () {
      scheduled.push("Notified: " + users[i].name);
      console.log("Notified:", users[i].name);
    }, 100 * (i + 1));
  }

  return scheduled;
}

const logs = scheduleNotifications([
  { name: "Ada" },
  { name: "Grace" },
  { name: "Linus" },
]);
console.log("Final count:", logs.length);`,
    errorLog: `Final count: 0
/app/notify.js:6
      scheduled.push("Notified: " + users[i].name);
                                             ^

TypeError: Cannot read properties of undefined (reading 'name')
    at Timeout._onTimeout (/app/notify.js:6:46)
    at listOnTimeout (node:internal/timers:581:17)
    at process.processTimers (node:internal/timers:519:7)`,
  },
  {
    id: "cpp-pointer-bounds",
    label: "C++: Pointer & Bounds Bug",
    shortTitle: "C++ Bounds/Pointer",
    language: "C++",
    sourceCode: `#include <iostream>
#include <vector>

int* buildPrefixWindow(const std::vector<int>& values) {
    int localSum = 0;
    for (size_t i = 0; i <= values.size(); ++i) {
        localSum += values[i];
    }
    int* resultPtr = &localSum;
    return resultPtr;
}

int main() {
    std::vector<int> nums = {10, 20, 30, 40};
    int* total = buildPrefixWindow(nums);
    std::cout << "Total: " << *total << std::endl;
    return 0;
}`,
    errorLog: `warning: address of stack memory associated with local variable 'localSum' returned [-Wreturn-stack-address]
=================================================================
==4219==ERROR: AddressSanitizer: heap-buffer-overflow on address 0x602000000020
READ of size 4 at 0x602000000020 thread T0
    #0 0x104a1b2c0 in buildPrefixWindow(std::vector<int> const&) main.cpp:7
    #1 0x104a1b410 in main main.cpp:15
SUMMARY: AddressSanitizer: heap-buffer-overflow main.cpp:7`,
  },
];
