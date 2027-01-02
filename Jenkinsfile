pipeline {
    agent any

    parameters {
        string(
            name: 'TAGS',
            defaultValue: '@smoke',
            description: 'Cucumber tag expression (e.g., @smoke, @api, @ui, not @bug, @bug, @225014H, @G28-004)'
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
        TARGET_TAGS = "${params.TAGS ?: '@smoke'}"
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
                        npx cypress run --expose tags="${TARGET_TAGS}"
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
