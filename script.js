/* ════════════════════════════════════════
   CALC — calc-script.js
   DOM Manipulation · Event Handling
   Arithmetic · Keyboard · Error Handling
════════════════════════════════════════ */

(function() {
    'use strict';

    /* ════════════════════════════════════════
       STATE
    ════════════════════════════════════════ */
    const state = {
        current: '0', // what's shown on display
        expression: '', // full expression string (shown above)
        operator: null, // pending operator symbol
        operand: null, // first operand value (number)
        justCalculated: false, // did we just press equals?
        hasDecimal: false, // guard double decimal
        memory: 0, // memory store
        hasMemory: false,
        parenCount: 0, // open parens tracker
        history: [], // [{expr, result}]
        historyOpen: true,
    };

    /* ════════════════════════════════════════
       DOM ELEMENTS
    ════════════════════════════════════════ */
    const displayMain = document.getElementById('displayMain');
    const displayExpr = document.getElementById('expression');
    const memLabel = document.getElementById('memLabel');
    const historyPanel = document.getElementById('historyPanel');
    const historyList = document.getElementById('historyList');
    const histEmpty = document.getElementById('histEmpty');
    const clearHistBtn = document.getElementById('clearHistory');
    const btnGrid = document.querySelector('.btn-grid');

    /* ════════════════════════════════════════
       DISPLAY HELPERS
    ════════════════════════════════════════ */

    /**
     * Update the main display with auto-scaling font size.
     */
    function updateDisplay(value, isError = false) {
        const str = String(value);
        displayMain.textContent = str;
        displayMain.classList.toggle('error', isError);

        // Font size scaling based on length
        const len = str.replace(/[^0-9.]/g, '').length;
        if (len > 14) displayMain.style.fontSize = '1.2rem';
        else if (len > 10) displayMain.style.fontSize = '1.6rem';
        else if (len > 7) displayMain.style.fontSize = '2rem';
        else displayMain.style.fontSize = '';
    }

    function updateExpression(expr) {
        displayExpr.textContent = expr;
    }

    function flashResult() {
        displayMain.classList.remove('result-flash');
        void displayMain.offsetWidth; // reflow
        displayMain.classList.add('result-flash');
        displayMain.addEventListener('animationend', () => {
            displayMain.classList.remove('result-flash');
        }, { once: true });
    }

    function shakeDisplay() {
        displayMain.closest('.display').classList.remove('shake');
        void displayMain.closest('.display').offsetWidth;
        displayMain.closest('.display').classList.add('shake');
    }

    function updateMemLabel() {
        memLabel.textContent = state.hasMemory ? `M: ${formatNum(state.memory)}` : '';
    }

    function highlightActiveOp(op) {
        document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active-op'));
        if (op) {
            document.querySelectorAll('.btn-op').forEach(b => {
                if (b.dataset.val === op) b.classList.add('active-op');
            });
        }
    }

    /* ════════════════════════════════════════
       NUMBER FORMATTING
    ════════════════════════════════════════ */

    function formatNum(n) {
        if (!isFinite(n)) return n > 0 ? 'Infinity' : '-Infinity';
        // Cap decimal precision to avoid floating-point noise
        const s = parseFloat(n.toPrecision(12)).toString();
        // Add thousands separators only when not in scientific notation
        if (s.includes('e')) return s;
        const [int, dec] = s.split('.');
        const intFormatted = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return dec !== undefined ? `${intFormatted}.${dec}` : intFormatted;
    }

    /* ════════════════════════════════════════
       CORE ARITHMETIC
    ════════════════════════════════════════ */

    const OPERATOR_MAP = {
        '+': (a, b) => a + b,
        '−': (a, b) => a - b,
        '×': (a, b) => a * b,
        '÷': (a, b) => {
            if (b === 0) throw new Error('Divide by zero');
            return a / b;
        },
    };

    /**
     * Execute the pending operation between state.operand and currentNum.
     */
    function calculate(opSymbol, a, b) {
        const fn = OPERATOR_MAP[opSymbol];
        if (!fn) throw new Error('Unknown operator');
        return fn(a, b);
    }

    /* ════════════════════════════════════════
       ACTION HANDLERS
    ════════════════════════════════════════ */

    function handleNum(digit) {
        if (state.justCalculated) {
            // Start fresh after an = press
            state.current = digit;
            state.expression = '';
            state.justCalculated = false;
        } else if (state.current === '0' && digit !== '.') {
            state.current = digit;
        } else {
            if (state.current.length >= 16) return; // max digits
            state.current += digit;
        }
        updateDisplay(state.current);
    }

    function handleDecimal() {
        if (state.justCalculated) {
            state.current = '0.';
            state.justCalculated = false;
        } else if (!state.current.includes('.')) {
            state.current += '.';
        }
        updateDisplay(state.current);
    }

    function handleOperator(op) {
        const currentNum = parseFloat(state.current.replace(/,/g, ''));

        if (isNaN(currentNum)) { shakeDisplay(); return; }

        if (state.operator && !state.justCalculated) {
            // Chain: evaluate previous operation first
            try {
                const result = calculate(state.operator, state.operand, currentNum);
                state.operand = result;
                state.current = formatNum(result);
                updateDisplay(state.current);
            } catch (err) {
                handleError(err.message);
                return;
            }
        } else {
            state.operand = currentNum;
        }

        state.operator = op;
        state.justCalculated = false;
        state.hasDecimal = false;

        updateExpression(`${formatNum(state.operand)} ${op}`);
        highlightActiveOp(op);

        // Prime display for next number input
        state.current = '0';
        updateDisplay('0');
    }

    function handleEquals() {
        if (!state.operator || state.operand === null) return;

        const currentNum = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(currentNum)) { shakeDisplay(); return; }

        const exprStr = `${formatNum(state.operand)} ${state.operator} ${formatNum(currentNum)}`;

        let result;
        try {
            result = calculate(state.operator, state.operand, currentNum);
        } catch (err) {
            handleError(err.message);
            return;
        }

        if (!isFinite(result)) {
            handleError('Math Error');
            return;
        }

        const formatted = formatNum(result);

        // Update history
        pushHistory(exprStr, formatted);

        updateExpression(`${exprStr} =`);
        state.current = formatted;
        updateDisplay(formatted);
        flashResult();

        // Reset operator state
        state.operator = null;
        state.operand = null;
        state.justCalculated = true;
        state.hasDecimal = false;
        highlightActiveOp(null);
    }

    function handleClear() {
        state.current = '0';
        state.expression = '';
        state.operator = null;
        state.operand = null;
        state.justCalculated = false;
        state.hasDecimal = false;
        state.parenCount = 0;
        updateDisplay('0');
        updateExpression('');
        highlightActiveOp(null);
    }

    function handleDelete() {
        if (state.justCalculated || state.current === '0') return;
        if (state.current.length <= 1) {
            state.current = '0';
        } else {
            state.current = state.current.slice(0, -1);
        }
        updateDisplay(state.current);
    }

    function handlePercent() {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n)) { shakeDisplay(); return; }
        const result = state.operand !== null ? (state.operand * n) / 100 : n / 100;
        state.current = formatNum(result);
        state.justCalculated = true;
        updateDisplay(state.current);
    }

    function handleSqrt() {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n)) { shakeDisplay(); return; }
        if (n < 0) { handleError('Invalid Input'); return; }
        const result = Math.sqrt(n);
        updateExpression(`√(${formatNum(n)})`);
        state.current = formatNum(result);
        state.justCalculated = true;
        updateDisplay(state.current);
        flashResult();
    }

    function handleSquare() {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n)) { shakeDisplay(); return; }
        const result = n * n;
        updateExpression(`(${formatNum(n)})²`);
        state.current = formatNum(result);
        state.justCalculated = true;
        updateDisplay(state.current);
        flashResult();
    }

    function handleInverse() {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n) || n === 0) { handleError('Divide by zero'); return; }
        const result = 1 / n;
        updateExpression(`1/(${formatNum(n)})`);
        state.current = formatNum(result);
        state.justCalculated = true;
        updateDisplay(state.current);
    }

    function handlePlusMinus() {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n)) return;
        state.current = formatNum(-n);
        updateDisplay(state.current);
    }

    function handlePi() {
        state.current = formatNum(Math.PI);
        state.justCalculated = false;
        updateDisplay(state.current);
    }

    function handleTrig(fn) {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n)) { shakeDisplay(); return; }
        const rad = (Math.PI / 180) * n; // use degrees
        let result;
        switch (fn) {
            case 'sin':
                result = Math.sin(rad);
                break;
            case 'cos':
                result = Math.cos(rad);
                break;
            case 'tan':
                if (Math.abs(Math.cos(rad)) < 1e-10) { handleError('Undefined'); return; }
                result = Math.tan(rad);
                break;
        }
        updateExpression(`${fn}(${formatNum(n)}°)`);
        state.current = formatNum(result);
        state.justCalculated = true;
        updateDisplay(state.current);
        flashResult();
    }

    function handleLog() {
        const n = parseFloat(state.current.replace(/,/g, ''));
        if (isNaN(n) || n <= 0) { handleError('Invalid Input'); return; }
        const result = Math.log10(n);
        updateExpression(`log(${formatNum(n)})`);
        state.current = formatNum(result);
        state.justCalculated = true;
        updateDisplay(state.current);
    }

    function handleParen() {
        // Smart paren: insert ( if no open parens pending, else )
        if (state.parenCount === 0) {
            state.parenCount++;
            updateExpression(displayExpr.textContent + ' (');
        } else {
            state.parenCount--;
            updateExpression(displayExpr.textContent + ' )');
        }
    }

    function handleError(message) {
        updateDisplay(message, true);
        shakeDisplay();
        // Reset operator state but keep display showing error
        state.operator = null;
        state.operand = null;
        state.justCalculated = true;
        state.current = '0';
        highlightActiveOp(null);
        // Auto-clear after 2s
        setTimeout(() => {
            if (displayMain.classList.contains('error')) {
                updateDisplay('0');
                updateExpression('');
                state.current = '0';
            }
        }, 2000);
    }

    /* ════════════════════════════════════════
       MEMORY
    ════════════════════════════════════════ */

    function handleMemory(action) {
        const n = parseFloat(state.current.replace(/,/g, ''));
        switch (action) {
            case 'mc':
                state.memory = 0;
                state.hasMemory = false;
                break;
            case 'mr':
                if (state.hasMemory) {
                    state.current = formatNum(state.memory);
                    updateDisplay(state.current);
                }
                break;
            case 'ms':
                if (!isNaN(n)) {
                    state.memory = n;
                    state.hasMemory = true;
                }
                break;
            case 'm+':
                if (!isNaN(n)) {
                    state.memory += n;
                    state.hasMemory = true;
                }
                break;
        }
        updateMemLabel();
    }

    /* ════════════════════════════════════════
       HISTORY
    ════════════════════════════════════════ */

    function pushHistory(expr, result) {
        state.history.unshift({ expr, result });
        if (state.history.length > 20) state.history.pop();
        renderHistory();
    }

    function renderHistory() {
        historyList.innerHTML = '';
        if (state.history.length === 0) {
            histEmpty.style.display = 'block';
            return;
        }
        histEmpty.style.display = 'none';
        state.history.forEach(({ expr, result }) => {
            const li = document.createElement('li');
            li.innerHTML = `<span class="hist-expr">${expr}</span><span class="hist-result">${result}</span>`;
            li.addEventListener('click', () => {
                state.current = result.replace(/,/g, '');
                updateDisplay(state.current);
                // Close history on item click
                toggleHistory(false);
            });
            historyList.appendChild(li);
        });
    }

    function toggleHistory(force) {
        state.historyOpen = force !== undefined ? force : !state.historyOpen;
        historyPanel.classList.toggle('open', state.historyOpen);
    }

    clearHistBtn.addEventListener('click', () => {
        state.history = [];
        renderHistory();
    });

    /* ════════════════════════════════════════
       BUTTON CLICK HANDLER (Event Delegation)
    ════════════════════════════════════════ */

    btnGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn');
        if (!btn) return;

        // Visual press feedback
        btn.classList.add('btn-pressed');
        setTimeout(() => btn.classList.remove('btn-pressed'), 120);

        const action = btn.dataset.action;
        const val = btn.dataset.val;

        dispatch(action, val);
    });

    /**
     * Central dispatch — called by both button clicks and keyboard events.
     */
    function dispatch(action, val) {
        switch (action) {
            case 'num':
                handleNum(val);
                break;
            case 'decimal':
                handleDecimal();
                break;
            case 'op':
                handleOperator(val);
                break;
            case 'equals':
                handleEquals();
                break;
            case 'clear':
                handleClear();
                break;
            case 'del':
                handleDelete();
                break;
            case 'percent':
                handlePercent();
                break;
            case 'sqrt':
                handleSqrt();
                break;
            case 'square':
                handleSquare();
                break;
            case 'inverse':
                handleInverse();
                break;
            case 'plusminus':
                handlePlusMinus();
                break;
            case 'pi':
                handlePi();
                break;
            case 'sin':
                handleTrig('sin');
                break;
            case 'cos':
                handleTrig('cos');
                break;
            case 'tan':
                handleTrig('tan');
                break;
            case 'log':
                handleLog();
                break;
            case 'paren':
                handleParen();
                break;
            case 'history':
                toggleHistory();
                break;
            case 'mc':
            case 'mr':
            case 'ms':
            case 'm+':
                handleMemory(action);
                break;
        }
    }

    /* ════════════════════════════════════════
       KEYBOARD INPUT HANDLER
    ════════════════════════════════════════ */

    /**
     * Maps keyboard keys → [action, val]
     */
    const KEY_MAP = {
        '0': ['num', '0'],
        '1': ['num', '1'],
        '2': ['num', '2'],
        '3': ['num', '3'],
        '4': ['num', '4'],
        '5': ['num', '5'],
        '6': ['num', '6'],
        '7': ['num', '7'],
        '8': ['num', '8'],
        '9': ['num', '9'],
        '.': ['decimal', null],
        ',': ['decimal', null],
        '+': ['op', '+'],
        '-': ['op', '−'],
        '*': ['op', '×'],
        '/': ['op', '÷'],
        'Enter': ['equals', null],
        '=': ['equals', null],
        'Backspace': ['del', null],
        'Delete': ['clear', null],
        'Escape': ['clear', null],
        '%': ['percent', null],
        'p': ['pi', null],
        'P': ['pi', null],
        's': ['sin', null],
        'S': ['sin', null],
        'c': ['cos', null],
        'C': ['cos', null],
        't': ['tan', null],
        'T': ['tan', null],
        'l': ['log', null],
        'L': ['log', null],
        'q': ['sqrt', null],
        'Q': ['sqrt', null],
        'h': ['history', null],
        'H': ['history', null],
    };

    document.addEventListener('keydown', (e) => {
        // Ignore if focus is in a form element (but we have none, so fine)
        const mapping = KEY_MAP[e.key];
        if (!mapping) return;

        e.preventDefault();

        const [action, val] = mapping;

        // Highlight corresponding button
        highlightKeyBtn(action, val);
        dispatch(action, val);
    });

    /**
     * Briefly flash the matching button when keyboard is used.
     */
    function highlightKeyBtn(action, val) {
        let selector;
        if (action === 'num') selector = `[data-action="num"][data-val="${val}"]`;
        else if (action === 'op') selector = `[data-action="op"][data-val="${val}"]`;
        else selector = `[data-action="${action}"]`;

        const btn = btnGrid.querySelector(selector);
        if (!btn) return;

        btn.classList.add('btn-pressed');
        setTimeout(() => btn.classList.remove('btn-pressed'), 140);
    }

    /* ════════════════════════════════════════
       INIT
    ════════════════════════════════════════ */

    function init() {
        updateDisplay('0');
        updateExpression('');
        renderHistory();
        console.log('%cCALC — ready ⚡ Press H for history', 'font-family:monospace;color:#00e5ff;font-weight:bold;');
    }

    init();

})();