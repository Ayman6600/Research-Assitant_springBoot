document.addEventListener('DOMContentLoaded', () => {
    const processBtn = document.getElementById('processBtn');
    const operationSelect = document.getElementById('operationSelect');
    const contentInput = document.getElementById('contentInput');
    const resultContainer = document.getElementById('resultContainer');
    const resultContent = document.getElementById('resultContent');
    const copyBtn = document.getElementById('copyBtn');
    const btnText = document.querySelector('.btn-text');
    const spinner = document.querySelector('.spinner');
    const toast = document.getElementById('toast');

    processBtn.addEventListener('click', async () => {
        const content = contentInput.value.trim();
        const operation = operationSelect.value;

        if (!content) {
            showToast('Please enter some content to process.', true);
            return;
        }

        // UI Loading State
        processBtn.disabled = true;
        btnText.classList.add('hidden');
        spinner.classList.remove('hidden');
        resultContainer.classList.add('hidden');

        try {
            const response = await fetch('/api/research/process', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ content, operation })
            });

            if (!response.ok) {
                throw new Error(`Server error: ${response.status}`);
            }

            const resultText = await response.text();
            
            // Render Result
            resultContent.textContent = resultText;
            resultContainer.classList.remove('hidden');
            resultContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            
        } catch (error) {
            console.error('Error processing request:', error);
            showToast('An error occurred while processing your request.', true);
        } finally {
            // Restore UI State
            processBtn.disabled = false;
            btnText.classList.remove('hidden');
            spinner.classList.add('hidden');
        }
    });

    copyBtn.addEventListener('click', () => {
        const textToCopy = resultContent.textContent;
        navigator.clipboard.writeText(textToCopy).then(() => {
            showToast('Copied to clipboard!');
        }).catch(err => {
            console.error('Failed to copy: ', err);
            showToast('Failed to copy text.', true);
        });
    });

    function showToast(message, isError = false) {
        toast.textContent = message;
        toast.style.background = isError ? 'rgba(239, 68, 68, 0.9)' : 'rgba(16, 185, 129, 0.9)';
        toast.classList.remove('hidden');
        
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    }
});
