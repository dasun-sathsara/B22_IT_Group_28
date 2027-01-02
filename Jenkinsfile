pipeline {
    agent any

    parameters {
        choice(
            name: 'SUITE',
            choices: ['smoke', 'regression', 'bugs-16', 'bugs-all'],
            description: 'smoke = @smoke (12) | regression = not @bug (all passing) | bugs-16 = @bug-16 (exact 16 bugs) | bugs-all = @bug (all 26 API+UI bug checks)'
        )
        string(
            name: 'CUSTOM_TAGS',
            defaultValue: '',
            description: 'Optional override tag expression (e.g., @225014H, @G28-004, @api). Leave blank to use SUITE.'
        )
        string(
            name: 'BASE_URL',
            defaultValue: 'http://localhost:8080',
            description: 'Running QA Training App base URL'
        )
    }

    environment {
        PATH = "/opt/homebrew/bin:/usr/local/bin:${env.PATH}"
        TARGET_URL = "${params.BASE_URL ?: 'http://localhost:8080'}"
        CYPRESS_BASE_URL = "${params.BASE_URL ?: 'http://localhost:8080'}"
        ELECTRON_RUN_AS_NODE = ""
    }

    stages {
        stage('Environment Check') {
            steps {
                sh '''
                    node -v
                    npm -v
                    curl -sf "${TARGET_URL}/api/health"
                    echo ""
                '''
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci --prefer-offline'
            }
        }

        stage('Run Cucumber & Cypress Tests') {
            steps {
                script {
                    def tagMap = [
                        'smoke'     : '@smoke',
                        'regression': 'not @bug',
                        'bugs-16'   : '@bug-16',
                        'bugs-all'  : '@bug'
                    ]
                    def selected = params.CUSTOM_TAGS?.trim()
                        ? params.CUSTOM_TAGS.trim()
                        : tagMap.getOrDefault(params.SUITE ?: 'smoke', '@smoke')
                    env.RESOLVED_TAGS = selected
                    echo "Running Cucumber tags: ${selected}"
                }
                withCredentials([
                    usernamePassword(
                        credentialsId: 'itqa-admin-creds',
                        usernameVariable: 'CYPRESS_adminUsername',
                        passwordVariable: 'CYPRESS_adminPassword'
                    ),
                    usernamePassword(
                        credentialsId: 'itqa-client-creds',
                        usernameVariable: 'CYPRESS_clientUsername',
                        passwordVariable: 'CYPRESS_clientPassword'
                    )
                ]) {
                    sh '''
                        unset ELECTRON_RUN_AS_NODE
                        npx cypress run --expose tags="${RESOLVED_TAGS}"
                    '''
                }
            }
        }
    }

    post {
        always {
            archiveArtifacts(
                artifacts: 'reports/**, cypress/screenshots/**',
                allowEmptyArchive: true
            )
            publishHTML(target: [
                allowMissing: true,
                alwaysLinkToLastBuild: true,
                keepAll: true,
                reportDir: 'reports',
                reportFiles: 'cucumber-report.html',
                reportName: 'Cucumber HTML Report'
            ])
        }
    }
}
